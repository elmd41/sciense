import { bossStages, type BossStage, type KnowledgeWave } from '../data/stages'
import type {
  AiMood,
  FinaleProfile,
  GameTtsConfig,
  MissionQuestion,
  QuestionFlowReason,
  RewardKind,
  SessionState,
} from '../types/game'
import {
  BOSS_HP_MULTIPLIER,
  GAME_WIDTH,
  OVERDRIVE_DURATION_MS,
  PLAYER_Y,
  STAGE_INTRO_MS,
  STAGE_QUESTION_COUNT,
  STAGE_QUESTION_DAMAGE_GATES,
} from './config'

export type Scene = 'menu' | 'battle' | 'question' | 'stage-clear' | 'game-over' | 'finale'
export type SignalMode = 'live' | 'fallback'
export type BossTelegraphKind =
  | 'sentinel-lock'
  | 'sentinel-scissors'
  | 'sentinel-drop'
  | 'forge-fan'
  | 'forge-columns'
  | 'forge-barrage'
  | 'titan-grid'
  | 'titan-pincer'
  | 'titan-array'
  | null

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
  hp: number
  maxHp: number
  weaponLevel: number
  overdriveMs: number
  fireCooldownMs: number
  hitFlashMs: number
  invulnerableMs: number
  facing: -1 | 1
}

export interface BossState {
  x: number
  y: number
  r: number
  hp: number
  maxHp: number
  enraged: boolean
  attackCycle: number
  dir: number
  fireCooldownMs: number
  hitFlashMs: number
  telegraphKind: BossTelegraphKind
  telegraphMs: number
  telegraphTotalMs: number
  telegraphTargetX: number | null
  telegraphTargetY: number | null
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
  shape?: 'pulse' | 'saw' | 'ember' | 'grid' | 'slug'
}

export interface BossHazard {
  kind: 'column' | 'beam'
  x: number
  y: number
  x2?: number
  y2?: number
  width: number
  height?: number
  ttlMs: number
  maxTtlMs: number
  damage: number
  color: string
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
  stageIntroMs: number
  stageIndex: number
  score: number
  questionIndex: number
  questionTriggerPending: boolean
  questionTriggerHpFloor: number
  questionOverflowDamage: number
  pendingRewardType: RewardKind | null
  pendingRewardValue: number
  weaponRewardsGrantedThisStage: number
  questionSeedPool: KnowledgeWave[]
  questionSeedDeck: KnowledgeWave[]
  questionBank: MissionQuestion[]
  questionBootLoading: boolean
  questionBackgroundLoading: boolean
  questionPendingBatches: number
  questionPaused: boolean
  questionLoading: boolean
  questionReason: QuestionFlowReason | null
  player: PlayerState
  boss: BossState
  bullets: Bullet[]
  bossHazards: BossHazard[]
  stars: Star[]
  pulses: Pulse[]
  session: SessionState
  hudMessage: HudMessage
  stageBanner: string
  bannerTimerMs: number
  finaleProfile: FinaleProfile | null
  redeployMs: number
  pointerDown: boolean
  impactFlashMs: number
  impactFlashColor: string
  cameraShakeMs: number
  cameraShakePower: number
  tts: GameTtsConfig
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
    hp: 3,
    maxHp: 5,
    weaponLevel: 1,
    overdriveMs: 0,
    fireCooldownMs: 132,
    hitFlashMs: 0,
    invulnerableMs: 0,
    facing: 1,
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
    enraged: false,
    attackCycle: 0,
    dir: 1,
    fireCooldownMs: 900,
    hitFlashMs: 0,
    telegraphKind: null,
    telegraphMs: 0,
    telegraphTotalMs: 0,
    telegraphTargetX: null,
    telegraphTargetY: null,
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
    stageIntroMs: 0,
    stageIndex: 0,
    score: 0,
    questionIndex: 0,
    questionTriggerPending: false,
    questionTriggerHpFloor: 0,
    questionOverflowDamage: 0,
    pendingRewardType: null,
    pendingRewardValue: 0,
    weaponRewardsGrantedThisStage: 0,
    questionSeedPool: getQuestionSeedPool(),
    questionSeedDeck: [],
    questionBank: [],
    questionBootLoading: false,
    questionBackgroundLoading: false,
    questionPendingBatches: 0,
    questionPaused: false,
    questionLoading: false,
    questionReason: null,
    player: createPlayer(),
    boss: createBoss(bossStages[0]),
    bullets: [],
    bossHazards: [],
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
    redeployMs: 0,
    pointerDown: false,
    impactFlashMs: 0,
    impactFlashColor: '#61f3ff',
    cameraShakeMs: 0,
    cameraShakePower: 0,
    tts: {
      mode: 'browser',
      enabled: false,
      profile: null,
    },
  }
}

export function getActiveStage(state: GameRuntime): BossStage {
  return bossStages[state.stageIndex]
}

export function getQuestionSeedPool(): KnowledgeWave[] {
  return bossStages.flatMap((stage) => stage.waves)
}

export function isQuestionBankBusy(state: GameRuntime) {
  return state.questionBootLoading || state.questionBackgroundLoading
}

export function isQuestionBankBlocking(state: GameRuntime) {
  return state.questionBootLoading && state.questionBank.length === 0
}

export function getStageQuestionCount() {
  return STAGE_QUESTION_COUNT
}

export function getNextQuestionThresholdHp(state: GameRuntime): number {
  const nextDamageGate = STAGE_QUESTION_DAMAGE_GATES[state.questionIndex]
  if (nextDamageGate === undefined) {
    return 0
  }

  return state.boss.maxHp * (1 - nextDamageGate)
}

export function getNextQuestionThresholdPercent(state: GameRuntime): number | null {
  const nextDamageGate = STAGE_QUESTION_DAMAGE_GATES[state.questionIndex]
  if (nextDamageGate === undefined) {
    return null
  }

  return Math.round((1 - nextDamageGate) * 100)
}

export function getRandomQuestionSeed(state: GameRuntime): KnowledgeWave | null {
  const pool = state.questionSeedPool.length > 0 ? state.questionSeedPool : getQuestionSeedPool()
  if (pool.length === 0) {
    return null
  }

  return pool[Math.floor(Math.random() * pool.length)] ?? null
}

export function buildQuestionBatchSeeds(state: GameRuntime, count = 5): KnowledgeWave[] {
  const pool = state.questionSeedPool.length > 0 ? state.questionSeedPool : getQuestionSeedPool()
  if (pool.length === 0) {
    return []
  }

  const activeSeedIds = new Set(pool.map((seed) => seed.id))
  state.questionSeedDeck = state.questionSeedDeck.filter((seed) => activeSeedIds.has(seed.id))

  const seeds: KnowledgeWave[] = []
  while (seeds.length < count) {
    if (state.questionSeedDeck.length === 0) {
      state.questionSeedDeck = shuffleKnowledgeWaves(pool)
    }

    const nextSeed = state.questionSeedDeck.shift()
    if (!nextSeed) {
      break
    }

    seeds.push(nextSeed)
  }

  return seeds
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
  state.stageIntroMs = STAGE_INTRO_MS
  state.questionIndex = 0
  state.questionTriggerPending = false
  state.questionTriggerHpFloor = getNextQuestionThresholdHp({ ...state, boss: createBoss(stage), questionIndex: 0 })
  state.questionOverflowDamage = 0
  state.pendingRewardType = null
  state.pendingRewardValue = 0
  state.weaponRewardsGrantedThisStage = 0
  state.questionSeedDeck = []
  state.questionBank = []
  state.questionPaused = false
  state.questionLoading = false
  state.questionBootLoading = false
  state.questionBackgroundLoading = false
  state.questionPendingBatches = 0
  state.questionReason = null
  state.redeployMs = 0
  state.boss = createBoss(stage)
  state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
  state.bullets = []
  state.bossHazards = []
  state.pulses = []
  state.stageBanner = `${stageIndex + 1} / 3  ${stage.bossName}`
  state.bannerTimerMs = 2400
  state.impactFlashMs = 0
  state.cameraShakeMs = 0
  state.cameraShakePower = 0
  state.player.x = GAME_WIDTH / 2
  state.player.targetX = GAME_WIDTH / 2
  state.player.y = PLAYER_Y
  state.player.facing = 1
  state.player.fireCooldownMs = 90
  state.player.hitFlashMs = 0
  state.player.invulnerableMs = 800

  if (freshMission) {
    state.score = 0
    state.player.hp = 3
    state.player.weaponLevel = 1
    state.player.overdriveMs = 0
    state.session = createSession()
    state.finaleProfile = null
  } else {
    state.score += 100
    state.player.hp = clamp(state.player.hp + 1, 1, state.player.maxHp)
    state.player.overdriveMs = Math.max(0, state.player.overdriveMs - 1200)
    state.session.score = state.score
  }

  state.session.currentStage = stageIndex + 1
  pushHudMessage(state, stage.intro, 'watchful', 4200)
}

export function startMission(state: GameRuntime) {
  startStage(state, 0, true)
}

function shuffleKnowledgeWaves(waves: KnowledgeWave[]) {
  const shuffled = waves.slice()
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = current
  }
  return shuffled
}

export function getPlannedOverdriveValue() {
  return OVERDRIVE_DURATION_MS
}
