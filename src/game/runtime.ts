import { bossStages, type BossStage, type KnowledgeWave } from '../data/stages'
import type { AiMood, FinaleProfile, QuestionFlowReason, SessionState } from '../types/game'
import { BOSS_HP_GATES, BOSS_HP_MULTIPLIER, GAME_WIDTH, PLAYER_Y, QUESTION_INTERVAL_MS } from './config'

export type Scene = 'menu' | 'battle' | 'question' | 'stage-clear' | 'game-over' | 'finale'
export type SignalMode = 'live' | 'fallback'

export interface Star {
  x: number
  y: number
  size: number
  speed: number
  alpha: number
}

export interface Pulse {
  x: number
  y: number
  radius: number
  growth: number
  alpha: number
  color: string
}

export interface PlayerState {
  x: number
  targetX: number
  y: number
  r: number
  shield: number
  maxShield: number
  weaponLevel: number
  overdriveMs: number
  fireCooldownMs: number
  hitFlashMs: number
  invulnerableMs: number
}

export interface BossState {
  x: number
  y: number
  r: number
  hp: number
  maxHp: number
  dir: number
  fireCooldownMs: number
  hitFlashMs: number
}

export interface Bullet {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  damage: number
  owner: 'player' | 'boss'
  ttlMs: number
}

export interface HudMessage {
  text: string
  mood: AiMood
  ttlMs: number
}

export interface GameRuntime {
  scene: Scene
  aiMode: SignalMode
  aiLabel: string
  clockMs: number
  stageElapsedMs: number
  nextQuestionAtMs: number
  stageIndex: number
  score: number
  questionIndex: number
  questionPaused: boolean
  questionLoading: boolean
  questionReason: QuestionFlowReason | null
  player: PlayerState
  boss: BossState
  bullets: Bullet[]
  stars: Star[]
  pulses: Pulse[]
  session: SessionState
  hudMessage: HudMessage
  stageBanner: string
  bannerTimerMs: number
  finaleProfile: FinaleProfile | null
  pointerDown: boolean
}

export type EngineCommand =
  | { type: 'request-question'; seed: KnowledgeWave; reason: QuestionFlowReason }
  | { type: 'stage-cleared' }
  | { type: 'mission-failed' }

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount
export const round = (value: number) => Math.round(value)

export function createSession(): SessionState {
  return {
    currentStage: 1,
    score: 0,
    combo: 0,
    maxCombo: 0,
    correctCount: 0,
    mistakes: 0,
    difficulty: 'adaptive',
    aiMood: 'watchful',
    earnedTitle: null,
    answeredCount: 0,
    missionStartedAt: Date.now(),
  }
}

export function createPlayer(): PlayerState {
  return {
    x: GAME_WIDTH / 2,
    targetX: GAME_WIDTH / 2,
    y: PLAYER_Y,
    r: 36,
    shield: 3,
    maxShield: 5,
    weaponLevel: 1,
    overdriveMs: 0,
    fireCooldownMs: 120,
    hitFlashMs: 0,
    invulnerableMs: 0,
  }
}

export function createBoss(stage: BossStage): BossState {
  const scaledHp = Math.round(stage.maxHp * BOSS_HP_MULTIPLIER)
  return {
    x: GAME_WIDTH / 2,
    y: 176,
    r: 108,
    hp: scaledHp,
    maxHp: scaledHp,
    dir: 1,
    fireCooldownMs: 900,
    hitFlashMs: 0,
  }
}

export function createStars(): Star[] {
  return Array.from({ length: 92 }, (_, index) => ({
    x: ((index * 173) % GAME_WIDTH) + Math.random() * 80,
    y: ((index * 97) % 900) + Math.random() * 60,
    size: 1 + Math.random() * 2.6,
    speed: 18 + Math.random() * 72,
    alpha: 0.3 + Math.random() * 0.6,
  }))
}

export function createRuntime(): GameRuntime {
  return {
    scene: 'menu',
    aiMode: 'fallback',
    aiLabel: 'AI ready',
    clockMs: 0,
    stageElapsedMs: 0,
    nextQuestionAtMs: QUESTION_INTERVAL_MS,
    stageIndex: 0,
    score: 0,
    questionIndex: 0,
    questionPaused: false,
    questionLoading: false,
    questionReason: null,
    player: createPlayer(),
    boss: createBoss(bossStages[0]),
    bullets: [],
    stars: createStars(),
    pulses: [],
    session: createSession(),
    hudMessage: {
      text: '星舰馆长待命中，准备进入正式拦截任务。',
      mood: 'watchful',
      ttlMs: 999999,
    },
    stageBanner: 'AI 星舰馆长挑战站',
    bannerTimerMs: 999999,
    finaleProfile: null,
    pointerDown: false,
  }
}

export function getActiveStage(state: GameRuntime): BossStage {
  return bossStages[state.stageIndex]
}

export function getStageQuestionSeed(state: GameRuntime): KnowledgeWave | null {
  return getActiveStage(state).waves[state.questionIndex] ?? null
}

export function getBossBarrierFloor(state: GameRuntime): number {
  if (state.questionIndex >= BOSS_HP_GATES.length) {
    return 0
  }

  return state.boss.maxHp * BOSS_HP_GATES[state.questionIndex]
}

export function getReviveQuestionSeed(state: GameRuntime): KnowledgeWave | null {
  const stage = getActiveStage(state)
  return stage.waves[Math.min(state.questionIndex, stage.waves.length - 1)] ?? null
}

export function pushHudMessage(
  state: GameRuntime,
  text: string,
  mood: AiMood,
  ttlMs = 5200,
) {
  state.hudMessage = { text, mood, ttlMs }
  state.session.aiMood = mood
}

export function addPulse(
  state: GameRuntime,
  x: number,
  y: number,
  color: string,
  radius = 28,
) {
  state.pulses.push({
    x,
    y,
    radius,
    growth: 180,
    alpha: 0.85,
    color,
  })
}

export function startStage(state: GameRuntime, stageIndex: number, freshMission: boolean) {
  const stage = bossStages[stageIndex]
  state.scene = 'battle'
  state.stageIndex = stageIndex
  state.stageElapsedMs = 0
  state.nextQuestionAtMs = QUESTION_INTERVAL_MS
  state.questionIndex = 0
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.boss = createBoss(stage)
  state.bullets = []
  state.pulses = []
  state.stageBanner = `${stageIndex + 1} / 3  ${stage.bossName}`
  state.bannerTimerMs = 2400
  state.player.x = GAME_WIDTH / 2
  state.player.targetX = GAME_WIDTH / 2
  state.player.y = PLAYER_Y
  state.player.fireCooldownMs = 90
  state.player.hitFlashMs = 0
  state.player.invulnerableMs = 800

  if (freshMission) {
    state.score = 0
    state.player.shield = 3
    state.player.weaponLevel = 1
    state.player.overdriveMs = 0
    state.session = createSession()
    state.finaleProfile = null
  } else {
    state.score += 100
    state.player.shield = clamp(state.player.shield + 1, 1, state.player.maxShield)
    state.player.overdriveMs = Math.max(0, state.player.overdriveMs - 1200)
    state.session.score = state.score
  }

  state.session.currentStage = stageIndex + 1
  pushHudMessage(state, stage.intro, 'watchful', 4200)
}

export function startMission(state: GameRuntime) {
  startStage(state, 0, true)
}
