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
  source: 'live' | 'fallback'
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
