import { bossStages, type BossStage, type KnowledgeWave } from '../data/stages'
import type {
  AiMood,
  FinaleProfile,
  GameTtsConfig,
  MissionQuestion,
  QuestionFlowReason,
  SessionState,
} from '../types/game'
import {
  BOSS_HP_MULTIPLIER,
  GAME_WIDTH,
  STAGE_MOB_KILLS_TARGET,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
  PLAYER_Y,
  STAGE_INTRO_MS,
  STAGE_QUESTION_COUNT,
  STAGE_XP_PER_QUESTION,
  SPATIAL_HASH_CELL_SIZE,
  GRADIENT_CACHE_MAX_SIZE,
  PERFORMANCE_MONITOR_ENABLED,
} from './config'
import {
  createCombatFeedbackState,
  type CombatFeedbackState,
} from './battleFeedback'
import {
  BASE_PLAYER_HP,
  BASE_PLAYER_MAX_HP,
  createPlayerBuildState,
  type PlayerBuildState,
} from './playerBuild'
import { PLAYER_ACCENT } from './playerPalette'
import { SpatialHashGrid } from './utils/spatialHash'
import { GradientCache } from './utils/gradientCache'
import { PerformanceMonitor } from './utils/performanceMonitor'

export type Scene = 'menu' | 'battle' | 'question' | 'stage-clear' | 'game-over' | 'finale'
export type SignalMode = 'live' | 'fallback'
export type StagePhase = 'mob' | 'boss'
export type BossPhase = 'base' | 'desperation'
export type BossDialogueKind = 'intro' | 'phase-break'
export type StageEnemyKind = 'scout' | 'forge-buoy' | 'terminal-subunit'
export type BossTelegraphKind =
  | 'sentinel-lock'
  | 'sentinel-scissors'
  | 'sentinel-drop'
  | 'forge-vertical-lock'
  | 'forge-horizontal-lock'
  | 'forge-sweep'
  | 'titan-summon'
  | 'titan-lightning-lock'
  | 'titan-chain-storm'
  | null
export type BossPattern = Exclude<BossTelegraphKind, null>
export type TelegraphMarkerKind =
  | 'vertical-lock'
  | 'horizontal-lock'
  | 'sweep'
  | 'drone-slot'
  | 'lightning-target'
export type TelegraphMarkerOrientation = 'vertical' | 'horizontal'
export type BossHazardStyle = 'laser' | 'sweep' | 'lightning'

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
  targetY: number
  r: number
  hp: number
  maxHp: number
  build: PlayerBuildState
  overdriveMs: number
  fireCooldownMs: number
  wingmanFireCooldownMs: number
  missileCooldownMs: number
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
  phase: BossPhase
  attackCycle: number
  dir: number
  fireCooldownMs: number
  hitFlashMs: number
  telegraphKind: BossTelegraphKind
  telegraphMs: number
  telegraphTotalMs: number
  telegraphTargetX: number | null
  telegraphTargetY: number | null
  telegraphMarkers: BossTelegraphMarker[]
  phasePauseMs: number
  pendingPhaseBreak: BossPhase | null
  phaseOverflowDamage: number
  patternBag: BossPattern[]
  lastPattern: BossPattern | null
  openingTauntPlayed: boolean
}

export interface BossDialogueState {
  text: string
  visible: boolean
  ttlMs: number
  maxTtlMs: number
  anchorX: number
  anchorY: number
  kind: BossDialogueKind | null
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
  shape?: 'pulse' | 'laser' | 'saw' | 'ember' | 'grid' | 'slug' | 'missile'
  source?: 'player' | 'wingman' | 'missile'
  accent?: string
}

export interface WingmanBeam {
  x1: number
  y1: number
  x2: number
  y2: number
  ttlMs: number
  maxTtlMs: number
  damage: number
  accent: string
  temporary: boolean
}

export interface BossTelegraphMarker {
  kind: TelegraphMarkerKind
  x: number
  y: number
  x2?: number
  y2?: number
  width: number
  height?: number
  color: string
  orientation?: TelegraphMarkerOrientation
  delayMs?: number
  vx?: number
  vy?: number
  slot?: number
  chainIndex?: number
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
  style?: BossHazardStyle
  delayMs?: number
  vx?: number
  vy?: number
}

export interface StageEnemy {
  id: string
  kind: StageEnemyKind
  x: number
  y: number
  targetX: number
  targetY: number
  vx: number
  vy: number
  r: number
  hp: number
  maxHp: number
  fireCooldownMs: number
  entranceMs: number
  hitFlashMs: number
  slot: number
  stageScaled: boolean
  patternClockMs: number
}

export interface EnemyDrone {
  id: string
  x: number
  y: number
  targetX: number
  targetY: number
  r: number
  hp: number
  maxHp: number
  fireCooldownMs: number
  entranceMs: number
  slot: number
  phaseScaled: boolean
  hitFlashMs: number
}

export interface LightningTarget {
  id: string
  x: number
  y: number
  width: number
  height: number
  ttlMs: number
  maxTtlMs: number
  strikeDelayMs: number
  chainIndex: number
  struck: boolean
  impactMs: number
  syncFireOnResolve: boolean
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
  stageIntroChip: string
  stageIntroTitle: string
  stageIntroText: string
  stageIndex: number
  stagePhase: StagePhase
  score: number
  mobKills: number
  stageXp: number
  xpPerQuestion: number
  mobKillsTarget: number
  questionsTriggeredFromXp: number
  mobSpawned: number
  mobSpawnCooldownMs: number
  questionGateIndex: number
  questionTriggerPending: boolean
  questionSeedPool: KnowledgeWave[]
  questionSeedDeck: KnowledgeWave[]
  questionSeedQueue: KnowledgeWave[]
  questionBank: MissionQuestion[]
  questionBootLoading: boolean
  questionBackgroundLoading: boolean
  questionPendingBatches: number
  questionPaused: boolean
  questionLoading: boolean
  questionReason: QuestionFlowReason | null
  player: PlayerState
  boss: BossState
  enemies: StageEnemy[]
  bullets: Bullet[]
  wingmanBeams: WingmanBeam[]
  bossHazards: BossHazard[]
  enemyDrones: EnemyDrone[]
  lightningTargets: LightningTarget[]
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
  feedback: CombatFeedbackState
  bossDialogue: BossDialogueState
  tts: GameTtsConfig
  // 性能优化组件
  spatialHash: SpatialHashGrid<StageEnemy>  // 空间哈希网格，用于碰撞检测优化
  gradientCache: GradientCache  // 渐变缓存，避免每帧重复创建
  performanceMonitor?: PerformanceMonitor  // 性能监控（可选）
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
    targetY: PLAYER_Y,
    r: 32,
    hp: BASE_PLAYER_HP,
    maxHp: BASE_PLAYER_MAX_HP,
    build: createPlayerBuildState(),
    overdriveMs: 0,
    fireCooldownMs: 132,
    wingmanFireCooldownMs: 180,
    missileCooldownMs: 900,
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
    r: 96,
    hp: scaledHp,
    maxHp: scaledHp,
    phase: 'base',
    attackCycle: 0,
    dir: 1,
    fireCooldownMs: 900,
    hitFlashMs: 0,
    telegraphKind: null,
    telegraphMs: 0,
    telegraphTotalMs: 0,
    telegraphTargetX: null,
    telegraphTargetY: null,
    telegraphMarkers: [],
    phasePauseMs: 0,
    pendingPhaseBreak: null,
    phaseOverflowDamage: 0,
    patternBag: [],
    lastPattern: null,
    openingTauntPlayed: false,
  }
}

export function createBossDialogueState(): BossDialogueState {
  return {
    text: '',
    visible: false,
    ttlMs: 0,
    maxTtlMs: 0,
    anchorX: GAME_WIDTH / 2,
    anchorY: 160,
    kind: null,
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
    stageIntroChip: '',
    stageIntroTitle: '',
    stageIntroText: '',
    stageIndex: 0,
    stagePhase: 'mob',
    score: 0,
    mobKills: 0,
    stageXp: 0,
    xpPerQuestion: STAGE_XP_PER_QUESTION,
    mobKillsTarget: STAGE_MOB_KILLS_TARGET,
    questionsTriggeredFromXp: 0,
    mobSpawned: 0,
    mobSpawnCooldownMs: 0,
    questionGateIndex: 0,
    questionTriggerPending: false,
    questionSeedPool: getQuestionSeedPool(),
    questionSeedDeck: [],
    questionSeedQueue: [],
    questionBank: [],
    questionBootLoading: false,
    questionBackgroundLoading: false,
    questionPendingBatches: 0,
    questionPaused: false,
    questionLoading: false,
    questionReason: null,
    player: createPlayer(),
    boss: createBoss(bossStages[0]),
    enemies: [],
    bullets: [],
    wingmanBeams: [],
    bossHazards: [],
    enemyDrones: [],
    lightningTargets: [],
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
    impactFlashColor: PLAYER_ACCENT,
    cameraShakeMs: 0,
    cameraShakePower: 0,
    feedback: createCombatFeedbackState(),
    bossDialogue: createBossDialogueState(),
    tts: {
      mode: 'browser',
      enabled: false,
      profile: null,
    },
    // 性能优化组件初始化
    spatialHash: new SpatialHashGrid(SPATIAL_HASH_CELL_SIZE),
    gradientCache: new GradientCache(GRADIENT_CACHE_MAX_SIZE),
    performanceMonitor: PERFORMANCE_MONITOR_ENABLED ? new PerformanceMonitor() : undefined,
  }
}

export function getActiveStage(state: GameRuntime): BossStage {
  return bossStages[state.stageIndex]
}

export function getQuestionSeedPool(): KnowledgeWave[] {
  return bossStages.flatMap((stage, stageIndex) =>
    stage.waves.map((wave) => ({
      ...wave,
      stageTag: wave.stageTag ?? `phase-${stageIndex + 1}`,
    })),
  )
}

export function getMissionQuestionSeedPool(state: GameRuntime) {
  return state.questionSeedPool.length > 0 ? state.questionSeedPool : getQuestionSeedPool()
}

export function isQuestionBankBusy(state: GameRuntime) {
  return state.questionBootLoading || state.questionBackgroundLoading
}

export function isQuestionBankBlocking(state: GameRuntime) {
  return state.questionBootLoading && state.questionBank.length === 0
}

export function getQuestionGateCount() {
  return STAGE_QUESTION_COUNT
}

export function getNextQuestionXpTarget(state: GameRuntime): number | null {
  if (state.questionsTriggeredFromXp >= STAGE_QUESTION_COUNT) {
    return null
  }

  return (state.questionsTriggeredFromXp + 1) * state.xpPerQuestion
}

export function getXpToNextQuestion(state: GameRuntime): number | null {
  const nextTarget = getNextQuestionXpTarget(state)
  if (nextTarget === null) {
    return null
  }

  return Math.max(0, nextTarget - state.stageXp)
}

export function getXpSegmentProgress(state: GameRuntime) {
  const nextTarget = getNextQuestionXpTarget(state)
  if (nextTarget === null) {
    return null
  }

  const segmentFloor = state.questionsTriggeredFromXp * state.xpPerQuestion
  return {
    current: Math.max(0, state.stageXp - segmentFloor),
    total: state.xpPerQuestion,
  }
}

export function getFallbackQuestionSeed(state: GameRuntime): KnowledgeWave | null {
  const pool = getMissionQuestionSeedPool(state)
  if (pool.length === 0) {
    return null
  }

  return pool[Math.floor(Math.random() * pool.length)] ?? null
}

export function buildQuestionBatchSeeds(state: GameRuntime, count = 5): KnowledgeWave[] {
  const pool = getMissionQuestionSeedPool(state)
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

export function getAiStatusLabel(state: GameRuntime) {
  if (state.aiMode === 'live') {
    return '馆长在线'
  }

  return '离线演示'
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

export function getPlayerArenaBounds() {
  return {
    minX: PLAYER_MIN_X,
    maxX: PLAYER_MAX_X,
    minY: PLAYER_MIN_Y,
    maxY: PLAYER_MAX_Y,
  }
}

export function startStage(state: GameRuntime, stageIndex: number, freshMission: boolean) {
  const stage = bossStages[stageIndex]
  state.scene = 'battle'
  state.stageIndex = stageIndex
  state.stagePhase = 'mob'
  state.stageElapsedMs = 0
  state.stageIntroMs = STAGE_INTRO_MS
  state.stageIntroChip = `第 ${stageIndex + 1} 阶段`
  state.stageIntroTitle = '前哨清扫'
  state.stageIntroText = stage.mobIntro
  state.mobKills = 0
  state.stageXp = 0
  state.xpPerQuestion = STAGE_XP_PER_QUESTION
  state.mobKillsTarget = STAGE_MOB_KILLS_TARGET
  state.questionsTriggeredFromXp = 0
  state.mobSpawned = 0
  state.mobSpawnCooldownMs = 420
  state.questionGateIndex = 0
  state.questionTriggerPending = false
  state.questionPaused = false
  state.questionLoading = false
  state.questionBootLoading = false
  state.questionBackgroundLoading = false
  state.questionPendingBatches = 0
  state.questionReason = null
  state.redeployMs = 0
  state.boss = createBoss(stage)
  state.enemies = []
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
  state.enemyDrones = []
  state.lightningTargets = []
  state.pulses = []
  state.stageBanner = ''
  state.bannerTimerMs = 0
  state.impactFlashMs = 0
  state.cameraShakeMs = 0
  state.cameraShakePower = 0
  state.feedback = createCombatFeedbackState()
  state.bossDialogue = createBossDialogueState()
  state.player.x = GAME_WIDTH / 2
  state.player.targetX = GAME_WIDTH / 2
  state.player.y = clamp(PLAYER_Y, PLAYER_MIN_Y, PLAYER_MAX_Y)
  state.player.targetY = state.player.y
  state.player.facing = 1
  state.player.fireCooldownMs = 90
  state.player.wingmanFireCooldownMs = 180
  state.player.missileCooldownMs = 900
  state.player.hitFlashMs = 0
  state.player.invulnerableMs = 800

  if (freshMission) {
    state.score = 0
    state.player.hp = BASE_PLAYER_HP
    state.player.maxHp = BASE_PLAYER_MAX_HP
    state.player.build = createPlayerBuildState()
    state.player.overdriveMs = 0
    state.questionSeedDeck = []
    state.questionSeedQueue = []
    state.questionBank = []
    state.session = createSession()
    state.finaleProfile = null
  } else {
    state.score += 100
    state.player.hp = clamp(state.player.hp + 1, 1, state.player.maxHp)
    state.player.overdriveMs = Math.max(0, state.player.overdriveMs - 1200)
    state.session.score = state.score
  }

  state.session.currentStage = stageIndex + 1
  state.boss.fireCooldownMs = 2200
  pushHudMessage(state, stage.mobIntro, 'watchful', 4200)
}

export function startMission(state: GameRuntime) {
  startStage(state, 0, true)
}

export function startBossPhase(state: GameRuntime) {
  const stage = getActiveStage(state)

  state.stagePhase = 'boss'
  state.stageElapsedMs = 0
  state.stageIntroMs = STAGE_INTRO_MS
  state.stageIntroChip = 'Boss 入场'
  state.stageIntroTitle = stage.bossName
  state.stageIntroText = stage.bossIntro
  state.redeployMs = 0
  state.questionTriggerPending = false
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.mobSpawnCooldownMs = 0
  state.enemies = []
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
  state.enemyDrones = []
  state.lightningTargets = []
  state.feedback = createCombatFeedbackState()
  state.bossDialogue = createBossDialogueState()
  state.boss = createBoss(stage)
  state.boss.fireCooldownMs =
    state.stageIndex === 0
      ? 2200
      : state.stageIndex === 1
        ? 1500
        : 1100
  state.player.x = GAME_WIDTH / 2
  state.player.targetX = GAME_WIDTH / 2
  state.player.y = clamp(PLAYER_Y, PLAYER_MIN_Y, PLAYER_MAX_Y)
  state.player.targetY = state.player.y
  state.player.facing = 1
  state.player.hitFlashMs = 0
  state.player.invulnerableMs = 900
  state.player.missileCooldownMs = 900
  state.stageBanner = ''
  state.bannerTimerMs = 0
  pushHudMessage(state, stage.bossIntro, 'alert', 4200)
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
