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

const BATTLE_HOLD_MS = 150

export function CanvasGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const runtimeRef = useRef<GameRuntime | null>(null)
  const frameRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const questionRequestRef = useRef(0)
  const questionBatchRequestRef = useRef(0)
  const battleHoldTimerRef = useRef<number | null>(null)
  const battlePendingPointerRef = useRef<{ x: number; y: number } | null>(null)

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

  const setPlayerTargetX = useCallback((runtime: GameRuntime, nextX: number) => {
    const clampedX = clamp(nextX, 136, 1464)
    runtime.player.targetX = clampedX
    if (clampedX > runtime.player.x + 6) {
      runtime.player.facing = 1
    } else if (clampedX < runtime.player.x - 6) {
      runtime.player.facing = -1
    }
  }, [])

  const clearBattleHold = useCallback(() => {
    if (battleHoldTimerRef.current !== null) {
      window.clearTimeout(battleHoldTimerRef.current)
      battleHoldTimerRef.current = null
    }

    battlePendingPointerRef.current = null
    const runtime = runtimeRef.current
    if (runtime) {
      runtime.pointerDown = false
    }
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
    await prepareQuestionCycle('后台题库正在装填本轮随机题目。')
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
    if (import.meta.env.DEV) {
      window.__game_test_api = {
        runtime,
        modalRef,
      }
    }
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
        configureManagedTts(null)
        pushHudMessage(
          runtime,
          bootstrapResult.value.questionSeedCount > 0
            ? `后台已装载 ${bootstrapResult.value.questionSeedCount} 道随机题目种子。`
            : '未发现后台题库，继续使用本地默认题库。',
          bootstrapResult.value.questionSeedCount > 0 ? 'supportive' : 'watchful',
          3600,
        )
      } else {
        configureManagedTts(null)
      }

      renderGame(ctx, runtime)
      void prepareQuestionCycle('后台题库正在预加载本轮随机题目。')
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

      if (import.meta.env.DEV && event.key === 'Enter') {
        if (current.scene === 'menu') {
          void beginMission()
        } else if (current.scene === 'stage-clear') {
          invalidateQuestionFlows()
          continueAfterStageClear(current)
          renderCurrentFrame(canvasRef.current, current)
          if ((current.scene as GameRuntime['scene']) === 'finale') {
            void launchFinaleFlow(runtimeRef, canvasRef, current)
          } else {
            void prepareQuestionCycle('后台题库正在装填下一阶段随机题目。')
          }
        } else if (current.scene === 'game-over' || current.scene === 'finale') {
          setModal(null)
          void beginMission()
        }
      }

      renderGame(ctx, current)
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current)
      }

      clearBattleHold()
      window.removeEventListener('keydown', onKeyDown)
      stopManagedSpeech()
      delete window.render_game_to_text
      delete window.advanceTime
      delete window.__game_test_api
    }
  }, [beginMission, clearBattleHold, invalidateQuestionFlows, prepareQuestionCycle, setPlayerTargetX])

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
      currentModal.rewardType,
      currentModal.rewardValue,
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
      continueUnlockAtMs: performance.now() + 3000,
      attempts: currentModal.attempts,
      rewardType: currentModal.rewardType,
      rewardValue: currentModal.rewardValue,
    })
  }

  const handleContinue = () => {
    const currentModal = modalRef.current
    const runtime = runtimeRef.current
    if (!currentModal?.result || !runtime) {
      return
    }

    if (currentModal.continueUnlockAtMs > performance.now()) {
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

      if (currentModal.reason === 'stage' && nextAttempts >= 2) {
        applyQuestionResolution(runtime, currentModal.result, currentModal.reason, false)
        setModal(null)
        renderCurrentFrame(canvasRef.current, runtime)
        return
      }

      setModal({
        ...currentModal,
        result: null,
        continueUnlockAtMs: 0,
        openedAtMs: performance.now(),
        attempts: nextAttempts,
      })
      return
    }

    applyQuestionResolution(runtime, currentModal.result, currentModal.reason, true)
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
      setPlayerTargetX(runtime, point.x)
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
        void prepareQuestionCycle('后台题库正在装填下一阶段随机题目。')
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
            if (!runtime || runtime.scene === 'question') {
              return
            }

            if (runtime.scene === 'battle') {
              clearBattleHold()
              battlePendingPointerRef.current = { x: event.clientX, y: event.clientY }
              battleHoldTimerRef.current = window.setTimeout(() => {
                const latestRuntime = runtimeRef.current
                const pendingPointer = battlePendingPointerRef.current
                battleHoldTimerRef.current = null
                if (!latestRuntime || latestRuntime.scene !== 'battle' || !pendingPointer) {
                  return
                }

                latestRuntime.pointerDown = true
                handleCanvasAction(pendingPointer.x, pendingPointer.y)
              }, BATTLE_HOLD_MS)
              return
            }

            handleCanvasAction(event.clientX, event.clientY)
          }}
          onPointerMove={(event) => {
            const runtime = runtimeRef.current
            if (!runtime || runtime.scene !== 'battle') {
              return
            }

            if (runtime.pointerDown) {
              handleCanvasAction(event.clientX, event.clientY)
              return
            }

            if (battlePendingPointerRef.current) {
              battlePendingPointerRef.current = { x: event.clientX, y: event.clientY }
            }
          }}
          onPointerUp={clearBattleHold}
          onPointerLeave={clearBattleHold}
          onPointerCancel={clearBattleHold}
        />

        {modal ? (
          <QuestionModal
            loading={modal.loading}
            reason={modal.reason}
            attempts={modal.attempts}
            question={modal.question}
            result={modal.result}
            continueUnlockAtMs={modal.continueUnlockAtMs}
            rewardType={modal.rewardType}
            rewardValue={modal.rewardValue}
            onAnswer={handleAnswer}
            onContinue={handleContinue}
          />
        ) : null}
      </div>
    </div>
  )
}

