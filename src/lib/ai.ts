import { buildFallbackQuestion, getFallbackFinale, getFallbackReaction } from '../data/fallbacks'
import type { KnowledgeWave } from '../data/stages'
import type {
  AdminBootstrap,
  AdminKeyRotationResult,
  AiQuestionGenerationRequest,
  AiQuestionGenerationResult,
  AiHealthStatus,
  AiReaction,
  FinaleProfile,
  GameEvent,
  GameBootstrap,
  ManagedTtsProfile,
  MissionQuestion,
  QuestionRequestContext,
  SessionState,
  SpeechPlaybackRecord,
  TtsGenerationRecord,
} from '../types/game'

const AI_TIMEOUT_MS = 1500
const AI_BATCH_TIMEOUT_MS = 65000
const ADMIN_KEY_STORAGE_KEY = 'science-admin-key'
let runtimeAdminKey = ''

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function clearLegacyAdminKeyStorage() {
  try {
    window.localStorage.removeItem(ADMIN_KEY_STORAGE_KEY)
  } catch {
    // Ignore storage access errors and keep the session key in memory only.
  }
}

export function getStoredAdminKey() {
  clearLegacyAdminKeyStorage()
  return runtimeAdminKey.trim()
}

export function setStoredAdminKey(value: string) {
  clearLegacyAdminKeyStorage()
  runtimeAdminKey = value.trim()
}

function getAdminHeaders(): HeadersInit {
  const adminKey = getStoredAdminKey()
  return adminKey ? { 'X-Admin-Key': adminKey } : {}
}

async function readErrorDetail(response: Response) {
  try {
    const payload = (await response.json()) as { detail?: string }
    if (payload?.detail) {
      return payload.detail
    }
  } catch {
    // Ignore non-JSON error bodies and fall back to the status text.
  }

  return response.statusText || `Request failed: ${response.status}`
}

async function requestJson<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new ApiError(response.status, await readErrorDetail(response))
    }

    if (response.status === 204) {
      return undefined as T
    }

    return (await response.json()) as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试。')
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function postJson<T>(url: string, payload: unknown, timeoutMs: number): Promise<T> {
  return requestJson<T>(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
    timeoutMs,
  )
}

async function getJson<T>(url: string, timeoutMs = AI_TIMEOUT_MS, headers?: HeadersInit): Promise<T> {
  return requestJson<T>(
    url,
    {
      method: 'GET',
      headers,
    },
    timeoutMs,
  )
}

async function requestAdminJson<T>(
  url: string,
  init: RequestInit,
  timeoutMs = AI_BATCH_TIMEOUT_MS,
): Promise<T> {
  return requestJson<T>(
    url,
    {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        ...getAdminHeaders(),
      },
    },
    timeoutMs,
  )
}

export async function getAiHealth(): Promise<AiHealthStatus> {
  try {
    return await getJson<AiHealthStatus>('/api/health')
  } catch {
    return {
      mode: 'fallback',
      configured: false,
      model: 'demo-fallback',
      provider: 'fallback',
    }
  }
}

export async function getGameBootstrap(): Promise<GameBootstrap> {
  return getJson<GameBootstrap>('/api/game/bootstrap')
}

export async function getAdminBootstrap(): Promise<AdminBootstrap> {
  return getJson<AdminBootstrap>('/api/admin/bootstrap', AI_BATCH_TIMEOUT_MS, getAdminHeaders())
}

export async function getUsageStats(): Promise<{ totalQuestionsServed: number }> {
  return getJson<{ totalQuestionsServed: number }>('/api/admin/stats', AI_TIMEOUT_MS, getAdminHeaders())
}

export async function rotateAdminKey(
  currentKey: string,
  newKey: string,
  confirmKey: string,
): Promise<AdminKeyRotationResult> {
  return requestAdminJson<AdminKeyRotationResult>(
    '/api/admin/security/admin-key',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentKey, newKey, confirmKey }),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function saveAiApiSettings(payload: {
  aiApiKey: string
  ttsApiKey?: string
  useAiForTts: boolean
}): Promise<AdminBootstrap['aiSettings']> {
  return requestAdminJson<AdminBootstrap['aiSettings']>(
    '/api/admin/ai/settings',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_BATCH_TIMEOUT_MS,
  )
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

export async function getAiQuestionBatch(
  session: SessionState,
  fallbackSeeds: KnowledgeWave[],
  mode: 'boot' | 'background' = 'boot',
): Promise<MissionQuestion[]> {
  try {
    return await postJson<MissionQuestion[]>(
      '/api/ai/question-batch',
      {
        session,
        seeds: fallbackSeeds,
        mode,
      },
      AI_BATCH_TIMEOUT_MS,
    )
  } catch {
    return fallbackSeeds.map((seed) => buildFallbackQuestion(seed))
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

export async function importDefaultQuestions(): Promise<{ inserted: number; totalDefaults: number }> {
  return requestAdminJson('/api/admin/questions/import-defaults', { method: 'POST' }, AI_TIMEOUT_MS)
}

export async function generateAiQuestions(
  payload: AiQuestionGenerationRequest,
): Promise<AiQuestionGenerationResult> {
  return requestAdminJson<AiQuestionGenerationResult>(
    '/api/admin/questions/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function saveQuestion(
  payload: Record<string, unknown>,
  questionId?: number,
): Promise<AdminBootstrap['questions'][number]> {
  const url = questionId ? `/api/admin/questions/${questionId}` : '/api/admin/questions'
  const method = questionId ? 'PUT' : 'POST'
  return requestAdminJson<AdminBootstrap['questions'][number]>(
    url,
    {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function deleteQuestion(questionId: number): Promise<void> {
  await requestAdminJson<void>(
    `/api/admin/questions/${questionId}`,
    { method: 'DELETE' },
    AI_TIMEOUT_MS,
  )
}

export async function saveTtsProfile(
  payload: Record<string, unknown>,
  profileId?: number,
): Promise<ManagedTtsProfile> {
  const url = profileId ? `/api/admin/tts/profiles/${profileId}` : '/api/admin/tts/profiles'
  const method = profileId ? 'PUT' : 'POST'
  return requestAdminJson<ManagedTtsProfile>(
    url,
    {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function activateTtsProfile(profileId: number): Promise<ManagedTtsProfile> {
  return requestAdminJson<ManagedTtsProfile>(
    `/api/admin/tts/profiles/${profileId}/activate`,
    { method: 'POST' },
    AI_TIMEOUT_MS,
  )
}

export async function synthesizeTtsPreview(
  text: string,
  profileId?: number,
  contextTag = 'preview',
): Promise<TtsGenerationRecord> {
  return requestAdminJson<TtsGenerationRecord>(
    '/api/admin/tts/synthesize',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, profileId, contextTag }),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function syncQuestionAudioAsset(questionId: number): Promise<{ questionId: number; assets: unknown[] }> {
  return requestAdminJson<{ questionId: number; assets: unknown[] }>(
    `/api/admin/questions/${questionId}/audio/sync`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function syncAllQuestionAudioAssets(
  questionIds?: number[],
): Promise<{ ok: boolean; profileId: number; questionIds: number[]; prepared: number }> {
  return requestAdminJson<{ ok: boolean; profileId: number; questionIds: number[]; prepared: number }>(
    '/api/admin/tts/question-audio/sync',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        force: true,
        questionIds,
      }),
    },
    AI_BATCH_TIMEOUT_MS,
  )
}

export async function fetchQuestionSpeechAsset(
  questionBankId: number,
  textRole: 'correct_insight' | 'wrong_explanation',
  contextTag = 'gameplay',
): Promise<SpeechPlaybackRecord> {
  return postJson<SpeechPlaybackRecord>(
    '/api/game/tts/question-audio',
    {
      contextTag,
      questionId: questionBankId,
      textRole,
    },
    AI_BATCH_TIMEOUT_MS,
  )
}
