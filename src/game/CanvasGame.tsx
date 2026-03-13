import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { QuestionModal } from '../components/QuestionModal'
import { getAiHealth, getGameBootstrap } from '../lib/ai'
import { configureManagedTts, stopManagedSpeech } from '../lib/tts'
import { GAME_HEIGHT, GAME_WIDTH, NEXT_STAGE_BUTTON, RESTART_BUTTON, START_BUTTON } from './config'
import { triggerImpactEffect } from './feedback'
import styles from './CanvasGame.module.css'
import { renderGame } from './render'
import {
  buildQuestionResolution,
  getCanvasPoint,
  inRect,
  launchFinaleFlow,
  openQuestionFlow,
  primeQuestionBank,
  warmQuestionBank,
  renderCurrentFrame,
  speakText,
  type ModalState,
} from './sceneFlow'
import {
  continueAfterStageClear,
  updateGame,
  applyQuestionResolution,
} from './update'
import { buildTextState } from './textState'
import {
  clamp,
  createRuntime,
  isQuestionBankBlocking,
  pushHudMessage,
  startMission,
  type EngineCommand,
  type GameRuntime,
} from './runtime'

export function CanvasGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const runtimeRef = useRef<GameRuntime | null>(null)
  const frameRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const questionRequestRef = useRef(0)
  const questionBatchRequestRef = useRef(0)

  const [modal, setModal] = useState<ModalState | null>(null)
  const modalRef = useRef<ModalState | null>(null)

  const invalidateQuestionFlows = useCallback(() => {
    questionRequestRef.current += 1
    questionBatchRequestRef.current += 1
  }, [])

  const prepareQuestionCycle = useCallback(async (announceText: string) => {
    const runtime = runtimeRef.current
    if (!runtime || runtime.questionBootLoading) {
      return
    }

    questionBatchRequestRef.current += 1
    runtime.questionBank = []
    runtime.questionBackgroundLoading = false
    runtime.questionPendingBatches = 0
    pushHudMessage(runtime, announceText, 'analytical', 3200)
    renderCurrentFrame(canvasRef.current, runtime)

    await primeQuestionBank(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      runtime,
      5,
      false,
      true,
    )

    const latestRuntime = runtimeRef.current
    if (!latestRuntime) {
      return
    }

    void warmQuestionBank(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      2,
    )
  }, [])

  const beginMission = useCallback(async () => {
    const runtime = runtimeRef.current
    if (!runtime || isQuestionBankBlocking(runtime)) {
      return
    }

    invalidateQuestionFlows()
    setModal(null)
    startMission(runtime)
    renderCurrentFrame(canvasRef.current, runtime)
    await prepareQuestionCycle('后台题库正在装填本轮题目。')
  }, [invalidateQuestionFlows, prepareQuestionCycle])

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
            questionBatchRequestRef,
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

    void Promise.allSettled([getAiHealth(), getGameBootstrap()]).then((results) => {
      const [healthResult, bootstrapResult] = results

      if (healthResult.status === 'fulfilled') {
        runtime.aiMode = healthResult.value.mode
        runtime.aiLabel = healthResult.value.provider ?? healthResult.value.model
      }

      if (bootstrapResult.status === 'fulfilled') {
        if (bootstrapResult.value.questionSeeds.length > 0) {
          runtime.questionSeedPool = bootstrapResult.value.questionSeeds
          runtime.questionSeedDeck = []
        }
        runtime.tts = bootstrapResult.value.tts
        configureManagedTts(bootstrapResult.value.tts)
        pushHudMessage(
          runtime,
          bootstrapResult.value.questionSeedCount > 0
            ? `后台已装载 ${bootstrapResult.value.questionSeedCount} 道题库种子。`
            : '未发现后台题库，继续使用本地默认题库。',
          bootstrapResult.value.questionSeedCount > 0 ? 'supportive' : 'watchful',
          3600,
        )
      } else {
        configureManagedTts(null)
      }

      renderGame(ctx, runtime)
      void prepareQuestionCycle('后台题库正在预加载本轮题目。')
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
        void beginMission()
      }

      if (current.scene === 'stage-clear' && event.key === 'Enter') {
        invalidateQuestionFlows()
        continueAfterStageClear(current)
        if ((current.scene as GameRuntime['scene']) === 'finale') {
          void launchFinaleFlow(runtimeRef, canvasRef, current)
        } else {
          void prepareQuestionCycle('后台题库正在装填下一阶段题目。')
        }
      }

      if ((current.scene === 'game-over' || current.scene === 'finale') && event.key === 'Enter') {
        setModal(null)
        void beginMission()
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
      stopManagedSpeech()
      delete window.render_game_to_text
      delete window.advanceTime
    }
  }, [beginMission, invalidateQuestionFlows, prepareQuestionCycle])

  const handleAnswer = (choiceId: string, choiceLabel: string, choiceIndex: number) => {
    const currentModal = modalRef.current
    const runtime = runtimeRef.current
    if (!currentModal?.question || currentModal.result || !runtime) {
      return
    }

    const resolution = buildQuestionResolution(
      currentModal.question,
      choiceId,
      choiceLabel,
      choiceIndex,
      currentModal.openedAtMs,
    )
    if (!resolution) {
      return
    }

    runtime.session.aiMood = resolution.isCorrect ? 'supportive' : 'alert'
    triggerImpactEffect(
      runtime,
      resolution.isCorrect ? '#61f3ff' : '#ff8f6a',
      resolution.isCorrect ? 160 : 220,
      resolution.isCorrect ? 90 : 160,
      resolution.isCorrect ? 4 : 8,
    )
    speakText(resolution.explanation)

    setModal({
      ...currentModal,
      loading: false,
      reason: currentModal.reason,
      question: currentModal.question,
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
      void beginMission()
      return
    }

    if (runtime.scene === 'stage-clear' && inRect(point.x, point.y, NEXT_STAGE_BUTTON)) {
      invalidateQuestionFlows()
      continueAfterStageClear(runtime)
      renderCurrentFrame(canvasRef.current, runtime)
      if ((runtime.scene as GameRuntime['scene']) === 'finale') {
        void launchFinaleFlow(runtimeRef, canvasRef, runtime)
      } else {
        void prepareQuestionCycle('后台题库正在装填下一阶段题目。')
      }
      return
    }

    if ((runtime.scene === 'game-over' || runtime.scene === 'finale') && inRect(point.x, point.y, RESTART_BUTTON)) {
      setModal(null)
      void beginMission()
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
