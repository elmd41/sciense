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
export type QuestionFlowReason = 'stage'
export type QuestionSource = 'live' | 'fallback' | 'configured'
export type QuestionAudioTextRole = 'correct_insight' | 'wrong_explanation'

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
  questionBankId?: number | null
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
  questionGateIndex: number
  session: SessionState
}

export interface QuestionResolution {
  questionId: string
  questionBankId?: number | null
  isCorrect: boolean
  selectedId: string
  selectedLabel: string
  correctId: string
  correctLabel: string
  responseTimeMs: number
  explanation: string
  explanationTextRole: QuestionAudioTextRole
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
  playbackSource?: 'question-asset' | 'cache' | 'live' | 'browser'
  profile?: Partial<ManagedTtsProfile> | null
}

export interface SpeechPlaybackRecord {
  assetUrl: string
  assetPath?: string
  cached?: boolean
  providerMode?: 'remote' | 'browser'
  playbackSource?: 'question-asset'
  profile?: Partial<ManagedTtsProfile> | null
  questionAudioAssetId?: number
  textRole?: QuestionAudioTextRole
}

export interface QuestionBankItem {
  id: number
  code: string
  topic: string
  prompt: string
  choices: Array<{ id: string; label: string; tag?: string }>
  correctId: string
  correctInsight: string
  wrongExplanation: string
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
  questionAudioAssets: QuestionAudioAsset[]
  audioGenerationSummary: AudioGenerationSummary
  activeQuestionCount: number
  activeTtsProfile: ManagedTtsProfile | null
  voicePresets: VoicePreset[]
  lastAdminWriteAt: string | null
  recentAdminWrites: AdminWriteLog[]
  aiSettings: AdminAiSettings
}

export interface AdminAiSettings {
  provider: string
  model: string
  configured: boolean
  ttsConfigured: boolean
  aiApiKeyMasked: string | null
  ttsApiKeyMasked: string | null
  useAiForTts: boolean
}

export interface AiQuestionGenerationRequest {
  count: number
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

export interface QuestionAudioAsset {
  id: number
  questionId: number
  profileId: number
  textRole: QuestionAudioTextRole
  textHash: string
  cacheKey: string | null
  status: 'pending' | 'ready' | 'error' | 'stale'
  assetPath: string | null
  assetUrl: string | null
  errorMessage: string | null
  createdAt: string
  updatedAt: string
  questionTopic: string
  questionPrompt: string
  questionIsActive: boolean
  questionUpdatedAt: string
  previewText: string
  profileName: string
  profileVoice: string
  profileModel: string
}

export interface AudioGenerationSummary {
  activeProfileId: number | null
  activeQuestionCount: number
  totalExpected: number
  tracked: number
  missing: number
  ready: number
  pending: number
  error: number
  stale: number
}

export interface AdminWriteLog {
  id: number
  actionType: string
  targetType: string
  targetId: number | null
  status: string
  detail: Record<string, unknown> | null
  createdAt: string
}

export interface AdminKeyRotationResult {
  ok: boolean
  updatedAt: string
  storage: 'database'
}

export interface GameBootstrap {
  questionSeeds: Array<{
    id: string
    questionBankId?: number | null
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
