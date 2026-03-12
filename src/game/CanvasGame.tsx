import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react'

import { QuestionModal } from '../components/QuestionModal'
import { getAiHealth, getAiQuestion, getFinaleProfile } from '../lib/ai'
import type {
  MissionQuestion,
  QuestionFlowReason,
  QuestionRequestContext,
  QuestionResolution,
} from '../types/game'
import { GAME_HEIGHT, GAME_WIDTH, RESTART_BUTTON, START_BUTTON } from './config'
import styles from './CanvasGame.module.css'
import { renderGame } from './render'
import {
  continueAfterStageClear,
  updateGame,
  applyQuestionResolution,
} from './update'
import { buildTextState } from './textState'
import {
  clamp,
  createRuntime,
  getActiveStage,
  pushHudMessage,
  round,
  startMission,
  type EngineCommand,
  type GameRuntime,
} from './runtime'
import type { KnowledgeWave } from '../data/stages'

interface ModalState {
  reason: QuestionFlowReason
  loading: boolean
  seed: KnowledgeWave | null
  question: MissionQuestion | null
  result: QuestionResolution | null
  openedAtMs: number
  attempts: number
}

function renderCurrentFrame(canvas: HTMLCanvasElement | null, runtime: GameRuntime | null) {
  if (!canvas || !runtime) {
    return
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }

  renderGame(ctx, runtime)
}

function speakText(text: string) {
  if (!text || !('speechSynthesis' in window)) {
    return
  }

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'zh-CN'
  utterance.rate = 1.02
  utterance.pitch = 1
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

function inRect(x: number, y: number, rect: { x: number; y: number; w: number; h: number }) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
}

function getCanvasPoint(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const bounds = canvas.getBoundingClientRect()
  const scaleX = GAME_WIDTH / bounds.width
  const scaleY = GAME_HEIGHT / bounds.height
  return {
    x: (clientX - bounds.left) * scaleX,
    y: (clientY - bounds.top) * scaleY,
  }
}

async function launchFinaleFlow(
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

  const profile = await getFinaleProfile({ ...runtime.session }, 9)
  const latestRuntime = runtimeRef.current
  if (!latestRuntime || latestRuntime.scene !== 'finale') {
    return
  }

  latestRuntime.finaleProfile = profile
  latestRuntime.session.earnedTitle = profile.title
  renderCurrentFrame(canvasRef.current, latestRuntime)
  speakText(profile.summary)
}

async function openQuestionFlow(
  runtimeRef: MutableRefObject<GameRuntime | null>,
  canvasRef: MutableRefObject<HTMLCanvasElement | null>,
  questionRequestRef: MutableRefObject<number>,
  setModal: Dispatch<SetStateAction<ModalState | null>>,
  runtime: GameRuntime,
  seed: KnowledgeWave,
  reason: QuestionFlowReason,
) {
  const requestId = ++questionRequestRef.current
  const stage = getActiveStage(runtime)
  const context: QuestionRequestContext = {
    stageId: stage.id,
    stageName: stage.bossTitle,
    bossName: stage.bossName,
    topic: seed.topic,
    promptSeed: seed.prompt,
    rewardType:
      seed.reward === 'ammo'
        ? 'weapon'
        : seed.reward === 'shield'
          ? 'shield'
          : 'overdrive',
    rewardValue: seed.rewardValue,
    questionIndex: runtime.questionIndex,
    session: { ...runtime.session },
  }

  setModal({
    reason,
    loading: true,
    seed,
    question: null,
    result: null,
    openedAtMs: performance.now(),
    attempts: 0,
  })

  const question = await getAiQuestion(context, seed)

  if (questionRequestRef.current !== requestId) {
    return
  }

  const latestRuntime = runtimeRef.current
  if (!latestRuntime || !latestRuntime.questionPaused) {
    return
  }

  latestRuntime.questionLoading = false
  pushHudMessage(
    latestRuntime,
    reason === 'revive' ? '紧急复飞题已就绪，回答后恢复飞行。' : '问题已就绪，回答后才会解除 Boss 护盾。',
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
          attempts: current.attempts,
        }
      : current,
  )
  renderCurrentFrame(canvasRef.current, latestRuntime)
}

export function CanvasGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const runtimeRef = useRef<GameRuntime | null>(null)
  const frameRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const questionRequestRef = useRef(0)

  const [modal, setModal] = useState<ModalState | null>(null)
  const modalRef = useRef<ModalState | null>(null)

  useEffect(() => {
    modalRef.current = modal
  }, [modal])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    canvas.width = GAME_WIDTH
    canvas.height = GAME_HEIGHT

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return undefined
    }

    const runtime = createRuntime()
    runtimeRef.current = runtime
    renderGame(ctx, runtime)

    const handleCommands = (commands: EngineCommand[]) => {
      const activeRuntime = runtimeRef.current
      if (!activeRuntime) {
        return
      }

      commands.forEach((command) => {
        if (command.type === 'request-question') {
          void openQuestionFlow(
            runtimeRef,
            canvasRef,
            questionRequestRef,
            setModal,
            activeRuntime,
            command.seed,
            command.reason,
          )
        }
      })
    }

    window.render_game_to_text = () => buildTextState(runtime)
    window.advanceTime = async (ms: number) => {
      const steps = Math.max(1, Math.round(ms / (1000 / 60)))
      for (let index = 0; index < steps; index += 1) {
        const commands = updateGame(runtime, 1000 / 60)
        handleCommands(commands)
      }
      renderGame(ctx, runtime)
    }

    void getAiHealth().then((status) => {
      runtime.aiMode = status.mode
      runtime.aiLabel = status.provider ?? status.model
      renderGame(ctx, runtime)
    })

    const tick = (timestamp: number) => {
      if (lastTimeRef.current === 0) {
        lastTimeRef.current = timestamp
      }

      const runtimeNow = runtimeRef.current
      if (runtimeNow) {
        const dt = Math.min(timestamp - lastTimeRef.current, 34)
        const commands = updateGame(runtimeNow, dt)
        handleCommands(commands)
        renderGame(ctx, runtimeNow)
      }

      lastTimeRef.current = timestamp
      frameRef.current = window.requestAnimationFrame(tick)
    }

    frameRef.current = window.requestAnimationFrame(tick)

    const onKeyDown = (event: KeyboardEvent) => {
      const current = runtimeRef.current
      if (!current) {
        return
      }

      if (event.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) {
          void document.exitFullscreen()
        } else {
          void canvas.requestFullscreen()
        }
      }

      if (current.scene === 'menu' && (event.key === 'Enter' || event.key === ' ')) {
        startMission(current)
      }

      if (current.scene === 'stage-clear' && event.key === 'Enter') {
        continueAfterStageClear(current)
        if ((current.scene as GameRuntime['scene']) === 'finale') {
          void launchFinaleFlow(runtimeRef, canvasRef, current)
        }
      }

      if ((current.scene === 'game-over' || current.scene === 'finale') && event.key === 'Enter') {
        setModal(null)
        startMission(current)
      }

      if (current.scene === 'battle') {
        if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') {
          current.player.targetX = clamp(current.player.targetX - 170, 136, 1464)
        }

        if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
          current.player.targetX = clamp(current.player.targetX + 170, 136, 1464)
        }
      }

      renderGame(ctx, current)
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current)
      }

      window.removeEventListener('keydown', onKeyDown)
      window.speechSynthesis?.cancel()
      delete window.render_game_to_text
      delete window.advanceTime
    }
  }, [])

  const handleAnswer = (choiceId: string, choiceLabel: string) => {
    const currentModal = modalRef.current
    const runtime = runtimeRef.current
    if (!currentModal?.question || currentModal.result || !runtime) {
      return
    }

    const question = currentModal.question
    const correctChoice = question.choices.find((choice) => choice.id === question.correctId)
    if (!correctChoice) {
      return
    }

    const responseTimeMs = performance.now() - currentModal.openedAtMs
    const isCorrect = choiceId === question.correctId
    const explanation = isCorrect ? question.correctInsight : question.wrongExplanation
    const resolution: QuestionResolution = {
      isCorrect,
      selectedId: choiceId,
      selectedLabel: choiceLabel,
      correctId: question.correctId,
      correctLabel: correctChoice.label,
      responseTimeMs: round(responseTimeMs),
      explanation,
      rewardType: question.rewardType,
      rewardValue: question.rewardValue,
    }

    runtime.session.aiMood = isCorrect ? 'supportive' : 'alert'

    setModal({
      ...currentModal,
      loading: false,
      reason: currentModal.reason,
      question,
      result: resolution,
      attempts: currentModal.attempts,
    })
  }

  const handleContinue = () => {
    const currentModal = modalRef.current
    const runtime = runtimeRef.current
    if (!currentModal?.result || !runtime) {
      return
    }

    if (!currentModal.result.isCorrect) {
      const nextAttempts = currentModal.attempts + 1

      if (currentModal.reason === 'revive' && nextAttempts >= 2) {
        runtime.scene = 'game-over'
        runtime.stageBanner = '复飞失败'
        runtime.bannerTimerMs = 2600
        pushHudMessage(runtime, '同一复飞问题连续两次答错，本轮任务结束。', 'alert', 4600)
        setModal(null)
        renderCurrentFrame(canvasRef.current, runtime)
        return
      }

      setModal({
        ...currentModal,
        result: null,
        openedAtMs: performance.now(),
        attempts: nextAttempts,
      })
      return
    }

    applyQuestionResolution(runtime, currentModal.result, currentModal.reason)
    setModal(null)
    renderCurrentFrame(canvasRef.current, runtime)

    if (runtime.scene === 'stage-clear' && runtime.stageIndex >= 2) {
      return
    }
  }

  const handleCanvasAction = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    const runtime = runtimeRef.current
    if (!canvas || !runtime) {
      return
    }

    const point = getCanvasPoint(canvas, clientX, clientY)

    if (runtime.scene === 'battle') {
      runtime.player.targetX = clamp(point.x, 136, 1464)
      return
    }

    if (runtime.scene === 'menu' && inRect(point.x, point.y, START_BUTTON)) {
      startMission(runtime)
      renderCurrentFrame(canvasRef.current, runtime)
      return
    }

    if (runtime.scene === 'stage-clear') {
      continueAfterStageClear(runtime)
      renderCurrentFrame(canvasRef.current, runtime)
      if ((runtime.scene as GameRuntime['scene']) === 'finale') {
        void launchFinaleFlow(runtimeRef, canvasRef, runtime)
      }
      return
    }

    if ((runtime.scene === 'game-over' || runtime.scene === 'finale') && inRect(point.x, point.y, RESTART_BUTTON)) {
      setModal(null)
      startMission(runtime)
      renderCurrentFrame(canvasRef.current, runtime)
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          width={GAME_WIDTH}
          height={GAME_HEIGHT}
          onPointerDown={(event) => {
            const runtime = runtimeRef.current
            if (!runtime) {
              return
            }

            if (runtime.scene === 'question') {
              return
            }

            runtime.pointerDown = true
            handleCanvasAction(event.clientX, event.clientY)
          }}
          onPointerMove={(event) => {
            const runtime = runtimeRef.current
            if (!runtime?.pointerDown || runtime.scene !== 'battle') {
              return
            }

            handleCanvasAction(event.clientX, event.clientY)
          }}
          onPointerUp={() => {
            const runtime = runtimeRef.current
            if (runtime) {
              runtime.pointerDown = false
            }
          }}
          onPointerLeave={() => {
            const runtime = runtimeRef.current
            if (runtime) {
              runtime.pointerDown = false
            }
          }}
        />

        {modal ? (
          <QuestionModal
            loading={modal.loading}
            reason={modal.reason}
            attempts={modal.attempts}
            question={modal.question}
            result={modal.result}
            onAnswer={handleAnswer}
            onContinue={handleContinue}
          />
        ) : null}
      </div>
    </div>
  )
}
