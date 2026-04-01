import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { QuestionModal } from '../components/QuestionModal'
import { getAiHealth, getGameBootstrap } from '../lib/ai'
import {
  initAudio,
  playSound,
  preloadSounds,
  resumeAudioContext,
  stopBgm,
  suspendAudio,
} from '../lib/audio'
import { configureManagedTts, stopManagedSpeech } from '../lib/tts'
import {
  BACK_TO_MENU_BUTTON,
  NEXT_STAGE_BUTTON,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
  RESTART_BUTTON,
  START_BUTTON,
} from './config'
import { triggerImpactEffect } from './feedback'
import styles from './CanvasGame.module.css'
import { resetModalForRetry, type ModalState } from './questionModalState'
import { renderGame } from './render'
import {
  buildQuestionResolution,
  getCanvasPoint,
  inRect,
  launchFinaleFlow,
  openQuestionFlow,
  primeQuestionBank,
  refillMissionQuestionQueue,
  warmQuestionBank,
  renderCurrentFrame,
  speakQuestionExplanation,
} from './sceneFlow'
import { applyUpgradeCard, buildUpgradeOffer } from './upgrades'
import {
  continueAfterStageClear,
  updateGame,
  applyQuestionResolution,
} from './update'
import { buildTextState } from './textState'
import {
  clamp,
  createRuntime,
  getQuestionGateCount,
  isQuestionBankBlocking,
  pushHudMessage,
  startMission,
  type EngineCommand,
  type GameRuntime,
} from './runtime'

const BATTLE_DRAG_THRESHOLD = 12
const ADMIN_TITLE_CLICK_REGION = { x: 400, y: 60, w: 800, h: 120 }
const ADMIN_TITLE_CLICK_THRESHOLD = 5

function getExplanationHoldMs(isCorrect: boolean) {
  return isCorrect ? 0 : 5000
}

interface PointerSession {
  pointerId: number
  startX: number
  startY: number
  dragging: boolean
}

export function CanvasGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const runtimeRef = useRef<GameRuntime | null>(null)
  const frameRef = useRef<number | null>(null)
  const lastTimeRef = useRef<number>(0)
  const questionRequestRef = useRef(0)
  const questionBatchRequestRef = useRef(0)
  const pointerSessionRef = useRef<PointerSession | null>(null)
  const titleClickCountRef = useRef(0)
  const lastTitleClickTimeRef = useRef(0)

  const [modal, setModal] = useState<ModalState | null>(null)
  const modalRef = useRef<ModalState | null>(null)
  
  const invalidateQuestionFlows = useCallback(() => {
    questionRequestRef.current += 1
    questionBatchRequestRef.current += 1
  }, [])

  const syncMissionQuestionQueue = useCallback(async (
    announceText: string,
    options?: { resetQueuedQuestions?: boolean },
  ) => {
    const runtime = runtimeRef.current
    if (!runtime || runtime.questionBootLoading) {
      return
    }

    const questionGateCount = getQuestionGateCount()
    const shouldResetQueuedQuestions = options?.resetQueuedQuestions ?? false

    questionBatchRequestRef.current += 1
    if (shouldResetQueuedQuestions) {
      runtime.questionSeedQueue = []
      runtime.questionBank = []
    }
    runtime.questionBackgroundLoading = false
    runtime.questionPendingBatches = 0
    pushHudMessage(runtime, announceText, 'analytical', 3200)
    renderCurrentFrame(canvasRef.current, runtime)

    if (shouldResetQueuedQuestions || runtime.questionBank.length === 0) {
      await primeQuestionBank(
        runtimeRef,
        canvasRef,
        questionBatchRequestRef,
        runtime,
        questionGateCount,
        false,
        true,
      )
    } else {
      await refillMissionQuestionQueue(
        runtimeRef,
        canvasRef,
        questionBatchRequestRef,
        runtime,
      )
    }

    const latestRuntime = runtimeRef.current
    if (!latestRuntime) {
      return
    }

    void warmQuestionBank(
      runtimeRef,
      canvasRef,
      questionBatchRequestRef,
      1,
    )
  }, [])

  const setPlayerTarget = useCallback((runtime: GameRuntime, nextX: number, nextY: number) => {
    const clampedX = clamp(nextX, PLAYER_MIN_X, PLAYER_MAX_X)
    const clampedY = clamp(nextY, PLAYER_MIN_Y, PLAYER_MAX_Y)
    runtime.player.targetX = clampedX
    runtime.player.targetY = clampedY
    if (clampedX > runtime.player.x + 6) {
      runtime.player.facing = 1
    } else if (clampedX < runtime.player.x - 6) {
      runtime.player.facing = -1
    }
  }, [])

  const clearBattlePointer = useCallback(() => {
    pointerSessionRef.current = null
    const runtime = runtimeRef.current
    if (runtime) {
      runtime.pointerDown = false
    }
  }, [])

  const processCommands = useCallback((commands: EngineCommand[]) => {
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
  }, [])

  const beginMission = useCallback(async () => {
    const runtime = runtimeRef.current
    if (!runtime || isQuestionBankBlocking(runtime)) {
      return
    }

    // 首次点击激活音频上下文
    await resumeAudioContext()
    // 播放背景音乐（如果文件存在）
    // playBgm() // 暂时禁用，等待BGM文件

    invalidateQuestionFlows()
    setModal(null)
    startMission(runtime)
    renderCurrentFrame(canvasRef.current, runtime)
    await syncMissionQuestionQueue('馆长正在洗牌并装填本局知识牌池。', {
      resetQueuedQuestions: true,
    })
  }, [invalidateQuestionFlows, syncMissionQuestionQueue])

  useEffect(() => {
    modalRef.current = modal
  }, [modal])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return undefined
    }

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const nextWidth = Math.max(1, Math.round(bounds.width * dpr))
      const nextHeight = Math.max(1, Math.round(bounds.height * dpr))

      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth
        canvas.height = nextHeight
      }
    }

    resizeCanvas()

    const runtime = createRuntime()
    runtimeRef.current = runtime
    
    // 初始化音频系统
    initAudio()
    void preloadSounds()
    
    if (import.meta.env.DEV) {
      window.__game_test_api = {
        runtime,
        modalRef,
      }
    }
    renderGame(ctx, runtime)

    window.render_game_to_text = () => buildTextState(runtime, modalRef.current)
    window.advanceTime = async (ms: number) => {
      const steps = Math.max(1, Math.round(ms / (1000 / 60)))
      for (let index = 0; index < steps; index += 1) {
        const commands = updateGame(runtime, 1000 / 60)
        processCommands(commands)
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
          runtime.questionSeedPool = bootstrapResult.value.questionSeeds.map((seed) => ({
            ...seed,
            questionBankId: seed.questionBankId ?? undefined,
          }))
          if (runtime.scene === 'menu') {
            runtime.questionSeedDeck = []
            runtime.questionSeedQueue = []
          }
        }
        runtime.tts = bootstrapResult.value.tts
        configureManagedTts(bootstrapResult.value.tts)
        pushHudMessage(
          runtime,
          runtime.aiMode === 'live'
            ? `馆长 ${runtime.aiLabel} 已接入，本轮将使用整局知识牌池。`
            : bootstrapResult.value.questionSeedCount > 0
              ? `离线题库已装载 ${bootstrapResult.value.questionSeedCount} 道演示题。`
              : '未发现后台题库，继续使用本地默认题库。',
          bootstrapResult.value.questionSeedCount > 0 || runtime.aiMode === 'live' ? 'supportive' : 'watchful',
          3600,
        )
      } else {
        configureManagedTts(null)
      }

      renderGame(ctx, runtime)
      if (runtime.scene === 'menu') {
        void syncMissionQuestionQueue('馆长正在预加载本局知识牌池。', {
          resetQueuedQuestions: true,
        })
      }
    })

    const tick = (timestamp: number) => {
      if (lastTimeRef.current === 0) {
        lastTimeRef.current = timestamp
      }

      const runtimeNow = runtimeRef.current
      if (runtimeNow) {
        const dt = Math.min(timestamp - lastTimeRef.current, 34)
        const commands = updateGame(runtimeNow, dt)
        processCommands(commands)
        renderGame(ctx, runtimeNow)
      }

      lastTimeRef.current = timestamp
      frameRef.current = window.requestAnimationFrame(tick)
    }

    frameRef.current = window.requestAnimationFrame(tick)
    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas()
      const current = runtimeRef.current
      if (current) {
        renderGame(ctx, current)
      }
    })
    resizeObserver.observe(canvas)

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
            void syncMissionQuestionQueue('馆长正在续接本局知识牌池。')
          }
        } else if (current.scene === 'game-over' || current.scene === 'finale') {
          setModal(null)
          void beginMission()
        }
      }

      renderGame(ctx, current)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', resizeCanvas)

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current)
      }

      resizeObserver.disconnect()
      clearBattlePointer()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', resizeCanvas)
      stopManagedSpeech()
      stopBgm()
      suspendAudio()
      delete window.render_game_to_text
      delete window.advanceTime
      delete window.__game_test_api
    }
  }, [beginMission, clearBattlePointer, invalidateQuestionFlows, processCommands, setPlayerTarget, syncMissionQuestionQueue])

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
    // 播放答题结果音效
    playSound(resolution.isCorrect ? 'correct' : 'wrong')
    // 只有答错时才播放语音讲解
    if (!resolution.isCorrect) {
      speakQuestionExplanation(
        resolution.explanation,
        resolution.questionBankId ?? null,
        resolution.explanationTextRole,
      )
    }
    const holdMs = getExplanationHoldMs(resolution.isCorrect)
    const rewardOffer =
      resolution.isCorrect && !currentModal.rewardOfferGenerated
        ? buildUpgradeOffer(runtime, currentModal.question.id)
        : currentModal.rewardOffer

    setModal({
      ...currentModal,
      phase: 'result',
      loading: false,
      reason: currentModal.reason,
      question: currentModal.question,
      result: resolution,
      continueUnlockAtMs: performance.now() + holdMs,
      continueLockDurationMs: holdMs,
      attempts: currentModal.attempts,
      rewardOfferGenerated: resolution.isCorrect || currentModal.rewardOfferGenerated,
      rewardOffer,
      rewardSourceQuestionId: resolution.isCorrect ? currentModal.question.id : currentModal.rewardSourceQuestionId,
      selectedUpgradeId: null,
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

      if (nextAttempts >= 2) {
        applyQuestionResolution(runtime, currentModal.result, false)
        setModal(null)
        renderCurrentFrame(canvasRef.current, runtime)
        return
      }

      setModal({
        ...resetModalForRetry(currentModal),
        attempts: nextAttempts,
      })
      return
    }

    setModal({
      ...currentModal,
      phase: 'upgrade-select',
    })
  }

  const handleSelectUpgrade = (offerId: string) => {
    const currentModal = modalRef.current
    const runtime = runtimeRef.current
    if (!currentModal?.result || currentModal.phase !== 'upgrade-select' || currentModal.rewardClaimed || !runtime) {
      return
    }

    const selectedCard = currentModal.rewardOffer.find((card) => card.offerId === offerId)
    if (!selectedCard) {
      return
    }

    modalRef.current = {
      ...currentModal,
      rewardClaimed: true,
      selectedUpgradeId: selectedCard.id,
    }
    applyQuestionResolution(runtime, currentModal.result, true)
    applyUpgradeCard(runtime, selectedCard.id)
    setModal(null)
    renderCurrentFrame(canvasRef.current, runtime)
  }

  const handleCanvasAction = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    const runtime = runtimeRef.current
    if (!canvas || !runtime) {
      return
    }

    const point = getCanvasPoint(canvas, clientX, clientY)

    if (runtime.scene === 'battle') {
      setPlayerTarget(runtime, point.x, point.y)
      return
    }

    if (runtime.scene === 'menu' && inRect(point.x, point.y, START_BUTTON)) {
      void beginMission()
      return
    }

    if (runtime.scene === 'menu' && inRect(point.x, point.y, ADMIN_TITLE_CLICK_REGION)) {
      const now = Date.now()
      const timeSinceLastClick = now - lastTitleClickTimeRef.current
      
      if (timeSinceLastClick > 3000) {
        titleClickCountRef.current = 1
      } else {
        titleClickCountRef.current += 1
      }
      
      lastTitleClickTimeRef.current = now
      
      if (titleClickCountRef.current >= ADMIN_TITLE_CLICK_THRESHOLD) {
        titleClickCountRef.current = 0
        window.location.href = '/admin'
        return
      }
    }

    if (runtime.scene === 'stage-clear' && inRect(point.x, point.y, NEXT_STAGE_BUTTON)) {
      invalidateQuestionFlows()
      continueAfterStageClear(runtime)
      renderCurrentFrame(canvasRef.current, runtime)
      if ((runtime.scene as GameRuntime['scene']) === 'finale') {
        void launchFinaleFlow(runtimeRef, canvasRef, runtime)
      } else {
        void syncMissionQuestionQueue('馆长正在续接本局知识牌池。')
      }
      return
    }

    if ((runtime.scene === 'game-over' || runtime.scene === 'finale') && inRect(point.x, point.y, BACK_TO_MENU_BUTTON)) {
      setModal(null)
      runtime.scene = 'menu'
      renderCurrentFrame(canvasRef.current, runtime)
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
          onPointerDown={(event) => {
            const runtime = runtimeRef.current
            if (!runtime || runtime.scene === 'question') {
              return
            }

            if (runtime.scene === 'battle') {
              pointerSessionRef.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                dragging: false,
              }
              runtime.pointerDown = false
              event.currentTarget.setPointerCapture?.(event.pointerId)
              return
            }

            handleCanvasAction(event.clientX, event.clientY)
          }}
          onPointerMove={(event) => {
            const runtime = runtimeRef.current
            const pointerSession = pointerSessionRef.current
            if (!runtime || runtime.scene !== 'battle' || !pointerSession || pointerSession.pointerId !== event.pointerId) {
              return
            }

            if (!pointerSession.dragging) {
              const deltaX = event.clientX - pointerSession.startX
              const deltaY = event.clientY - pointerSession.startY
              if (Math.hypot(deltaX, deltaY) >= BATTLE_DRAG_THRESHOLD) {
                pointerSession.dragging = true
                runtime.pointerDown = true
              }
            }

            if (pointerSession.dragging) {
              handleCanvasAction(event.clientX, event.clientY)
            }
          }}
          onPointerUp={(event) => {
            const pointerSession = pointerSessionRef.current
            if (!pointerSession || pointerSession.pointerId !== event.pointerId) {
              clearBattlePointer()
              return
            }

            clearBattlePointer()
          }}
          onPointerLeave={clearBattlePointer}
          onPointerCancel={clearBattlePointer}
        />



        {modal ? (
          <QuestionModal
            phase={modal.phase}
            loading={modal.loading}
            attempts={modal.attempts}
            question={modal.question}
            result={modal.result}
            continueUnlockAtMs={modal.continueUnlockAtMs}
            continueLockDurationMs={modal.continueLockDurationMs}
            rewardOffer={modal.rewardOffer}
            onAnswer={handleAnswer}
            onContinue={handleContinue}
            onSelectUpgrade={handleSelectUpgrade}
          />
        ) : null}
      </div>
    </div>
  )
}

