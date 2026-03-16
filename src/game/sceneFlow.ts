import type { Dispatch, MutableRefObject, SetStateAction } from 'react'

import { buildFallbackQuestion } from '../data/fallbacks'
import type { KnowledgeWave } from '../data/stages'
import { getFinaleProfile } from '../lib/ai'
import type {
  MissionQuestion,
  QuestionFlowReason,
  QuestionResolution,
  RewardKind,
} from '../types/game'
import { GAME_HEIGHT, GAME_WIDTH } from './config'
import { renderGame } from './render'
import {
  buildQuestionBatchSeeds,
  isQuestionBankBusy,
  pushHudMessage,
  round,
  type GameRuntime,
} from './runtime'

type QuestionBatchMode = 'boot' | 'background'

function buildConfiguredQuestion(seed: KnowledgeWave): MissionQuestion {
  return {
    id: seed.id,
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

export interface ModalState {
  reason: QuestionFlowReason
  loading: boolean
  seed: KnowledgeWave | null
  question: MissionQuestion | null
  result: QuestionResolution | null
  continueUnlockAtMs: number
  openedAtMs: number
  attempts: number
  rewardType: RewardKind | null
  rewardValue: number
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

export function speakText(text: string) {
  void text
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
  const bounds = canvas.getBoundingClientRect()
  const scaleX = GAME_WIDTH / bounds.width
  const scaleY = GAME_HEIGHT / bounds.height
  return {
    x: (clientX - bounds.left) * scaleX,
    y: (clientY - bounds.top) * scaleY,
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
  speakText(profile.summary)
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

  setModal({
    reason,
    loading: true,
    seed,
    question: null,
    result: null,
    continueUnlockAtMs: 0,
    openedAtMs: performance.now(),
    attempts: 0,
    rewardType: reason === 'stage' ? runtime.pendingRewardType : null,
    rewardValue: reason === 'stage' ? runtime.pendingRewardValue : 0,
  })

  let question = runtime.questionBank.shift() ?? null
  if (!question) {
    if (isQuestionBankBusy(runtime)) {
      question = await waitForQuestionFromBank(runtimeRef, 12000)
    }

    if (!question) {
      await refillQuestionCycle(
        runtimeRef,
        canvasRef,
        questionBatchRequestRef,
        runtime,
      )
      question = runtimeRef.current?.questionBank.shift() ?? null
    }
  }

  if (!question) {
    question = buildFallbackQuestion(seed)
  }

  if (questionRequestRef.current !== requestId) {
    return
  }

  const latestRuntime = runtimeRef.current
  if (!latestRuntime || !latestRuntime.questionPaused) {
    return
  }

  if (
    latestRuntime.questionBank.length <= 5 &&
    !latestRuntime.questionBackgroundLoading &&
    !latestRuntime.questionBootLoading
  ) {
    void refillQuestionCycle(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      latestRuntime,
    )
  }

  latestRuntime.questionLoading = false
  pushHudMessage(
    latestRuntime,
    reason === 'revive' ? '紧急复飞题已就绪，回答后恢复飞行。' : '知识窗口已同步，完成判断后继续压制 Boss。',
    reason === 'revive' ? 'alert' : 'analytical',
    3800,
  )
  setModal((current) =>
    current
      ? {
          ...current,
          reason,
          loading: false,
          question,
          result: null,
          continueUnlockAtMs: current.continueUnlockAtMs,
          attempts: current.attempts,
          rewardType: current.rewardType,
          rewardValue: current.rewardValue,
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

    if (runtime.questionBank.length > 0) {
      return runtime.questionBank.shift() ?? null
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
  count = 5,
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
  batches = 2,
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
      5,
      true,
      false,
      'background',
    )
  }
}

export async function refillQuestionCycle(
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
      5,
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
    2,
  )
}

export function buildQuestionResolution(
  question: MissionQuestion,
  selectedId: string,
  selectedLabel: string,
  selectedIndex: number,
  openedAtMs: number,
  rewardType: RewardKind | null,
  rewardValue: number,
) {
  const correctIndex = question.choices.findIndex((choice) => choice.id === question.correctId)
  const correctChoice = correctIndex >= 0 ? question.choices[correctIndex] : null
  if (!correctChoice || selectedIndex < 0 || selectedIndex >= question.choices.length) {
    return null
  }

  const isCorrect = selectedIndex === correctIndex
  const explanation = isCorrect ? question.correctInsight : question.wrongExplanation

  return {
    isCorrect,
    selectedId,
    selectedLabel,
    correctId: question.correctId,
    correctLabel: correctChoice.label,
    responseTimeMs: round(performance.now() - openedAtMs),
    explanation,
    rewardType: rewardType ?? question.rewardType,
    rewardValue: rewardValue > 0 ? rewardValue : question.rewardValue,
  }
}
