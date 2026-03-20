import type { Dispatch, MutableRefObject, SetStateAction } from 'react'

import { buildFallbackQuestion } from '../data/fallbacks'
import type { KnowledgeWave } from '../data/stages'
import { getFinaleProfile } from '../lib/ai'
import { speakManagedText } from '../lib/tts'
import type {
  MissionQuestion,
  QuestionAudioTextRole,
  QuestionFlowReason,
  QuestionResolution,
} from '../types/game'
import { createLoadingModalState, type ModalState } from './questionModalState'
import { renderGame } from './render'
import {
  buildQuestionBatchSeeds,
  getQuestionGateCount,
  isQuestionBankBusy,
  pushHudMessage,
  round,
  type GameRuntime,
} from './runtime'
import { getCanvasLogicalPoint } from './viewport'

type QuestionBatchMode = 'boot' | 'background'

function buildConfiguredQuestion(seed: KnowledgeWave): MissionQuestion {
  return {
    id: seed.id,
    questionBankId: seed.questionBankId ?? null,
    topic: seed.topic,
    prompt: seed.prompt,
    choices: seed.choices,
    correctId: seed.correctId,
    rewardType: seed.reward === 'ammo' ? 'weapon' : seed.reward,
    rewardValue: seed.rewardValue,
    correctInsight: seed.supplement,
    wrongExplanation: seed.explanation,
    source: 'configured',
  }
}

export function renderCurrentFrame(
  canvas: HTMLCanvasElement | null,
  runtime: GameRuntime | null,
) {
  if (!canvas || !runtime) {
    return
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }

  renderGame(ctx, runtime)
}

export function speakQuestionExplanation(
  text: string,
  questionBankId: number | null | undefined,
  textRole: QuestionAudioTextRole,
  contextTag = 'gameplay',
) {
  speakManagedText(text, contextTag, {
    questionBankId,
    textRole,
  })
}

function takeQuestionFromBank(runtime: GameRuntime) {
  const hasQueuedQuestion = runtime.questionBank.length > 0
  const hasQueuedSeed = runtime.questionSeedQueue.length > 0

  if (!hasQueuedQuestion && !hasQueuedSeed) {
    return null
  }

  return {
    question: runtime.questionBank.shift() ?? null,
    seed: runtime.questionSeedQueue.shift() ?? null,
  }
}

export function inRect(
  x: number,
  y: number,
  rect: { x: number; y: number; w: number; h: number },
) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
}

export function getCanvasPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
) {
  const point = getCanvasLogicalPoint(canvas, clientX, clientY)
  return {
    x: point.x,
    y: point.y,
  }
}

export async function launchFinaleFlow(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  runtime: GameRuntime,
) {
  runtime.finaleProfile = {
    title: '称号生成中',
    summary: 'AI 馆长正在读取你的战斗轨迹、知识判断与武器升级记录。',
    badgeStyle: 'aurora',
    source: 'fallback',
  }
  pushHudMessage(runtime, '全部阶段完成，馆长正在生成正式称号。', 'delighted', 4200)
  renderCurrentFrame(canvasRef.current, runtime)

  const profile = await getFinaleProfile({ ...runtime.session }, runtime.session.answeredCount)
  const latestRuntime = runtimeRef.current
  if (!latestRuntime || latestRuntime.scene !== 'finale') {
    return
  }

  latestRuntime.finaleProfile = profile
  latestRuntime.session.earnedTitle = profile.title
  renderCurrentFrame(canvasRef.current, latestRuntime)
}

export async function openQuestionFlow(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  questionRequestRef: MutableRefObject<number>,
  questionBatchRequestRef: MutableRefObject<number>,
  setModal: Dispatch<SetStateAction<ModalState | null>>,
  runtime: GameRuntime,
  seed: KnowledgeWave,
  reason: QuestionFlowReason,
) {
  const requestId = ++questionRequestRef.current

  setModal(createLoadingModalState(reason, seed))

  let queuedEntry = takeQuestionFromBank(runtime)
  if (!queuedEntry) {
    if (isQuestionBankBusy(runtime)) {
      await waitForQuestionFromBank(runtimeRef, 12000)
      const waitedRuntime = runtimeRef.current
      queuedEntry = waitedRuntime ? takeQuestionFromBank(waitedRuntime) : null
    }

    if (!queuedEntry) {
      await refillMissionQuestionQueue(
        runtimeRef,
        canvasRef,
        questionBatchRequestRef,
        runtime,
      )
      const refilledRuntime = runtimeRef.current
      queuedEntry = refilledRuntime ? takeQuestionFromBank(refilledRuntime) : null
    }
  }

  const resolvedSeed = queuedEntry?.seed ?? seed
  const question = queuedEntry?.question ?? buildFallbackQuestion(resolvedSeed)

  if (questionRequestRef.current !== requestId) {
    return
  }

  const latestRuntime = runtimeRef.current
  if (!latestRuntime || !latestRuntime.questionPaused) {
    return
  }

  if (
    latestRuntime.questionBank.length <= 2 &&
    !latestRuntime.questionBackgroundLoading &&
    !latestRuntime.questionBootLoading
  ) {
    void refillMissionQuestionQueue(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      latestRuntime,
    )
  }

  latestRuntime.questionLoading = false
  pushHudMessage(
    latestRuntime,
    '知识门已开启。',
    'analytical',
    3800,
  )
  setModal((current) =>
    current
      ? {
          ...current,
          reason,
          loading: false,
          seed: resolvedSeed,
          question,
          result: null,
          continueUnlockAtMs: current.continueUnlockAtMs,
          continueLockDurationMs: current.continueLockDurationMs,
          attempts: current.attempts,
        }
      : current,
  )
  renderCurrentFrame(canvasRef.current, latestRuntime)
}

async function waitForQuestionFromBank(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  timeoutMs: number,
) {
  const startedAt = performance.now()

  while (performance.now() - startedAt < timeoutMs) {
    const runtime = runtimeRef.current
    if (!runtime) {
      return null
    }

    if (runtime.questionBank.length > 0 || runtime.questionSeedQueue.length > 0) {
      return runtime
    }

    if (!isQuestionBankBusy(runtime)) {
      return null
    }

    await new Promise((resolve) => window.setTimeout(resolve, 200))
  }

  return null
}

export async function primeQuestionBank(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  questionBatchRequestRef: MutableRefObject<number>,
  runtime: GameRuntime,
  count = 3,
  append = false,
  announce = true,
  mode: QuestionBatchMode = 'boot',
) {
  if (mode === 'boot' && runtime.questionBootLoading) {
    return
  }

  const seeds = buildQuestionBatchSeeds(runtime, count)
  if (seeds.length === 0) {
    return
  }

  if (mode === 'boot') {
    runtime.questionBootLoading = true
  } else {
    runtime.questionPendingBatches += 1
    runtime.questionBackgroundLoading = true
  }
  renderCurrentFrame(canvasRef.current, runtime)

  const requestId = ++questionBatchRequestRef.current
  try {
    const questions = seeds.map((seed) => buildConfiguredQuestion(seed))

    if (questionBatchRequestRef.current !== requestId) {
      return
    }

    const latestRuntime = runtimeRef.current
    if (!latestRuntime) {
      return
    }

    latestRuntime.questionSeedQueue = append
      ? [...latestRuntime.questionSeedQueue, ...seeds]
      : seeds.slice()
    latestRuntime.questionBank = append
      ? [...latestRuntime.questionBank, ...questions]
      : questions

    latestRuntime.aiMode = latestRuntime.aiMode === 'live' ? 'live' : 'fallback'

    if (announce) {
      pushHudMessage(
        latestRuntime,
        `题库已装填 ${latestRuntime.questionBank.length} 题`,
        'supportive',
        3200,
      )
    }
  } finally {
    const latestRuntime = runtimeRef.current ?? runtime
    if (mode === 'boot') {
      latestRuntime.questionBootLoading = false
    } else {
      latestRuntime.questionPendingBatches = Math.max(0, latestRuntime.questionPendingBatches - 1)
      latestRuntime.questionBackgroundLoading = latestRuntime.questionPendingBatches > 0
    }
    renderCurrentFrame(canvasRef.current, latestRuntime)
  }
}

export async function warmQuestionBank(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  questionBatchRequestRef: MutableRefObject<number>,
  batches = 1,
) {
  for (let index = 0; index < batches; index += 1) {
    const latestRuntime = runtimeRef.current
    if (!latestRuntime) {
      return
    }

    await primeQuestionBank(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      latestRuntime,
      Math.max(2, getQuestionGateCount() - 1),
      true,
      false,
      'background',
    )
  }
}

export async function refillMissionQuestionQueue(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  questionBatchRequestRef: MutableRefObject<number>,
  runtime: GameRuntime,
) {
  if (runtime.questionBank.length === 0) {
    await primeQuestionBank(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      runtime,
      getQuestionGateCount(),
      false,
      true,
      'boot',
    )
  }

  const latestRuntime = runtimeRef.current
  if (!latestRuntime || latestRuntime.questionBackgroundLoading || latestRuntime.questionPendingBatches > 0) {
    return
  }

  void warmQuestionBank(
    runtimeRef,
    canvasRef,
    questionBatchRequestRef,
    1,
  )
}

export function buildQuestionResolution(
  question: MissionQuestion,
  selectedId: string,
  selectedLabel: string,
  selectedIndex: number,
  openedAtMs: number,
): QuestionResolution | null {
  const correctIndex = question.choices.findIndex((choice) => choice.id === question.correctId)
  const correctChoice = correctIndex >= 0 ? question.choices[correctIndex] : null
  if (!correctChoice || selectedIndex < 0 || selectedIndex >= question.choices.length) {
    return null
  }

  const isCorrect = selectedIndex === correctIndex
  const explanation = isCorrect ? question.correctInsight : question.wrongExplanation

  return {
    isCorrect,
    questionId: question.id,
    questionBankId: question.questionBankId ?? null,
    selectedId,
    selectedLabel,
    correctId: question.correctId,
    correctLabel: correctChoice.label,
    responseTimeMs: round(performance.now() - openedAtMs),
    explanation,
    explanationTextRole: isCorrect ? 'correct_insight' : 'wrong_explanation',
    rewardType: question.rewardType,
    rewardValue: question.rewardValue,
  }
}
