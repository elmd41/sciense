import { buildFallbackQuestion, getFallbackFinale, getFallbackReaction } from '../data/fallbacks'
import type { KnowledgeWave } from '../data/stages'
import type {
  AiHealthStatus,
  AiReaction,
  FinaleProfile,
  GameEvent,
  MissionQuestion,
  QuestionRequestContext,
  SessionState,
} from '../types/game'

const AI_TIMEOUT_MS = 2500

async function postJson<T>(url: string, payload: unknown, timeoutMs: number): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`)
    }

    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export async function getAiHealth(): Promise<AiHealthStatus> {
  try {
    const response = await fetch('/api/health')

    if (!response.ok) {
      throw new Error(`Health check failed: ${response.status}`)
    }

    return (await response.json()) as AiHealthStatus
  } catch {
    return {
      mode: 'fallback',
      configured: false,
      model: 'demo-fallback',
      provider: 'fallback',
    }
  }
}

export async function getAiReaction(
  event: GameEvent,
  session: SessionState,
  topicCarrier: { topic: string },
): Promise<AiReaction> {
  try {
    return await postJson<AiReaction>('/api/ai/react', { event, session }, AI_TIMEOUT_MS)
  } catch {
    return getFallbackReaction(event, session, topicCarrier)
  }
}

export async function getAiQuestion(
  context: QuestionRequestContext,
  fallbackSeed: KnowledgeWave,
): Promise<MissionQuestion> {
  try {
    return await postJson<MissionQuestion>(
      '/api/ai/question',
      {
        stage: {
          id: context.stageId,
          bossName: context.bossName,
          bossTitle: context.stageName,
          currentStage: context.session.currentStage,
        },
        session: context.session,
        seed: {
          ...fallbackSeed,
          rewardType: context.rewardType,
        },
      },
      AI_TIMEOUT_MS,
    )
  } catch {
    return buildFallbackQuestion(fallbackSeed)
  }
}

export async function getFinaleProfile(
  session: SessionState,
  questionCount: number,
): Promise<FinaleProfile> {
  try {
    return await postJson<FinaleProfile>(
      '/api/ai/finale',
      { session, questionCount },
      AI_TIMEOUT_MS,
    )
  } catch {
    return getFallbackFinale(session)
  }
}
