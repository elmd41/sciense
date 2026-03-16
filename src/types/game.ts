export type AiMood =
  | 'watchful'
  | 'delighted'
  | 'supportive'
  | 'alert'
  | 'analytical'

export type AiAnimation = 'idle' | 'pulse' | 'celebrate' | 'scan' | 'console'

export type DifficultyMode = 'adaptive' | 'boost' | 'focus'

export type BadgeStyle = 'nova' | 'aurora' | 'ember'

export type RewardKind = 'weapon' | 'shield' | 'overdrive'
export type QuestionFlowReason = 'stage' | 'revive'
export type QuestionSource = 'live' | 'fallback' | 'configured'

export interface SessionState {
  currentStage: number
  score: number
  combo: number
  maxCombo: number
  correctCount: number
  mistakes: number
  difficulty: DifficultyMode
  aiMood: AiMood
  earnedTitle: string | null
  answeredCount: number
  missionStartedAt: number
}

export interface GameEvent {
  eventType: 'answer_submitted'
  questionId: string
  isCorrect: boolean
  responseTimeMs: number
  combo: number
  mistakes: number
  topic: string
}

export interface AiReaction {
  text: string
  mood: AiMood
  animation: AiAnimation
  priority: 'low' | 'medium' | 'high'
  speak: boolean
  source: 'live' | 'fallback'
}

export interface FinaleProfile {
  title: string
  summary: string
  badgeStyle: BadgeStyle
  source: 'live' | 'fallback'
}

export interface AiHealthStatus {
  mode: 'live' | 'fallback'
  configured: boolean
  model: string
  provider?: string
  lastQuestionSource?: 'live' | 'fallback' | 'mixed' | 'none'
  lastQuestionMode?: 'idle' | 'single' | 'boot' | 'background'
  lastQuestionBatchCount?: number
  lastQuestionDurationMs?: number
  lastError?: string | null
}

export interface AiQuestionChoice {
  id: string
  label: string
}

export interface MissionQuestion {
  id: string
  topic: string
  prompt: string
  choices: AiQuestionChoice[]
  correctId: string
  rewardType: RewardKind
  rewardValue: number
  correctInsight: string
  wrongExplanation: string
  source: QuestionSource
}

export interface QuestionRequestContext {
  stageId: string
  stageName: string
  bossName: string
  topic: string
  promptSeed: string
  rewardType: RewardKind
  rewardValue: number
  questionIndex: number
  session: SessionState
}

export interface QuestionResolution {
  isCorrect: boolean
  selectedId: string
  selectedLabel: string
  correctId: string
  correctLabel: string
  responseTimeMs: number
  explanation: string
  rewardType: RewardKind
  rewardValue: number
}

export interface VoicePreset {
  label: string
  value: string
}

export interface ManagedTtsProfile {
  id: number
  name: string
  provider: string
  model: string
  voice: string
  languageType: string
  instructions: string
  promptOptimize: boolean
  outputFormat: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface TtsGenerationRecord {
  id: number
  profileId: number | null
  cacheKey: string
  text: string
  contextTag: string
  requestId: string | null
  characters: number
  source: 'live' | 'fallback'
  status: string
  assetPath: string
  assetUrl: string
  expiresAt: number | null
  errorMessage: string | null
  createdAt: string
  cached?: boolean
  providerMode?: 'remote' | 'browser'
  profile?: Partial<ManagedTtsProfile> | null
}

export interface QuestionBankItem {
  id: number
  code: string
  topic: string
  prompt: string
  choices: Array<{ id: string; label: string; tag?: string }>
  correctId: string
  rewardType: RewardKind
  rewardValue: number
  correctInsight: string
  wrongExplanation: string
  stageTag: string
  difficultyTag: string
  priority: number
  isActive: boolean
  source: string
  createdAt: string
  updatedAt: string
}

export interface AdminBootstrap {
  questions: QuestionBankItem[]
  ttsProfiles: ManagedTtsProfile[]
  ttsGenerations: TtsGenerationRecord[]
  activeQuestionCount: number
  activeTtsProfile: ManagedTtsProfile | null
  voicePresets: VoicePreset[]
}

export interface AiQuestionGenerationRequest {
  count: number
  stageTag: string
  difficultyTag: string
  rewardType: RewardKind | 'mixed'
  topicHint: string
}

export interface AiQuestionGenerationResult {
  inserted: number
  skippedDuplicates: number
  questions: QuestionBankItem[]
}

export interface GameTtsConfig {
  mode: 'remote' | 'browser'
  enabled: boolean
  profile: Pick<ManagedTtsProfile, 'id' | 'name' | 'voice' | 'model'> | null
}

export interface GameBootstrap {
  questionSeeds: Array<{
    id: string
    topic: string
    prompt: string
    correctId: string
    reward: 'ammo' | 'shield' | 'overdrive'
    rewardValue: number
    supplement: string
    explanation: string
    choices: Array<{ id: string; label: string; tag?: string }>
    stageTag: string
    priority: number
  }>
  questionSeedCount: number
  tts: GameTtsConfig
}
