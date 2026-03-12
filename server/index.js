import 'dotenv/config'

import cors from 'cors'
import express from 'express'
import OpenAI from 'openai'

const port = Number(process.env.PORT ?? 8787)
const model = process.env.AI_MODEL ?? process.env.OPENAI_MODEL ?? 'gpt-4.1-mini'
const apiKey = process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? ''
const baseURL = process.env.AI_BASE_URL ?? process.env.OPENAI_BASE_URL
const hasApiKey = Boolean(apiKey)
const provider = process.env.AI_PROVIDER ?? (baseURL ? 'compatible' : 'openai')

const client = hasApiKey
  ? new OpenAI({
      apiKey,
      baseURL,
    })
  : null

const app = express()

app.use(cors())
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_request, response) => {
  response.json({
    mode: client ? 'live' : 'fallback',
    configured: hasApiKey,
    model,
    provider,
  })
})

app.post('/api/ai/react', async (request, response) => {
  const fallback = buildFallbackReaction(request.body?.event, request.body?.session)

  if (!client) {
    response.json(fallback)
    return
  }

  try {
    const parsed = await createJsonCompletion({
      temperature: 0.6,
      maxTokens: 220,
      messages: [
        {
          role: 'system',
          content:
            '你是科技馆触屏展项里的 AI 星舰馆长。请根据游客本次表现生成一句短反馈。' +
            '只输出 JSON，不要 Markdown。字段固定为 text, mood, animation, priority, speak。' +
            'mood 只能是 watchful, delighted, supportive, alert, analytical。' +
            'animation 只能是 idle, pulse, celebrate, scan, console。' +
            'priority 只能是 low, medium, high。' +
            'text 为简体中文，18 到 36 字。',
        },
        {
          role: 'user',
          content: JSON.stringify(request.body ?? {}),
        },
      ],
    })

    response.json(normalizeReaction(parsed))
  } catch (error) {
    console.error('AI reaction failed:', error)
    response.json(fallback)
  }
})

app.post('/api/ai/finale', async (request, response) => {
  const fallback = buildFallbackFinale(request.body?.session)

  if (!client) {
    response.json(fallback)
    return
  }

  try {
    const parsed = await createJsonCompletion({
      temperature: 0.7,
      maxTokens: 260,
      messages: [
        {
          role: 'system',
          content:
            '你是科技馆触屏展项里的 AI 星舰馆长。请根据整局表现生成一个称号和总结。' +
            '只输出 JSON，不要 Markdown。字段固定为 title, summary, badgeStyle。' +
            'title 要像科技馆勋章称号；summary 为简体中文 36 到 72 字；badgeStyle 只能是 nova, aurora, ember。',
        },
        {
          role: 'user',
          content: JSON.stringify(request.body ?? {}),
        },
      ],
    })

    response.json(normalizeFinale(parsed))
  } catch (error) {
    console.error('AI finale failed:', error)
    response.json(fallback)
  }
})

app.post('/api/ai/question', async (request, response) => {
  const fallback = buildFallbackQuestion(request.body)

  if (!client) {
    response.json(fallback)
    return
  }

  try {
    const stage = sanitizeStage(request.body?.stage)
    const session = sanitizeSession(request.body?.session)
    const seed = sanitizeSeed(request.body?.seed)

    const parsed = await createJsonCompletion({
      temperature: 0.85,
      maxTokens: 560,
      messages: [
        {
          role: 'system',
          content:
            '你是科技馆触屏展项里的 AI 星舰馆长，正在为横屏触控战斗游戏生成一道单选科学题。' +
            '只输出 JSON，不要 Markdown。字段固定为 id, topic, prompt, choices, correctId, rewardType, rewardValue, correctInsight, wrongExplanation。' +
            'choices 必须是长度为 3 的数组，每项只有 id 和 label。' +
            'rewardType 只能是 weapon, shield, overdrive。' +
            'prompt 为 18 到 40 个简体中文字符。' +
            'correctInsight 和 wrongExplanation 都要写成 70 到 130 个简体中文字符，像馆方展项里的讲解文案。' +
            'correctInsight 要解释为什么正确，并补充一点更深入的科学知识。' +
            'wrongExplanation 要解释为什么错，并帮助孩子重新理解再作答。' +
            '题目适合亲子和儿童，不要太学术，也不要太幼稚。',
        },
        {
          role: 'user',
          content: JSON.stringify({
            stage,
            session,
            seed,
            instruction:
              '优先沿用 seed 的主题和奖励方向，但请重写题面和解释，让它更像实时 AI 生成，而不是机械复述 seed。',
          }),
        },
      ],
    })

    response.json(normalizeQuestion(parsed, request.body))
  } catch (error) {
    console.error('AI question failed:', error)
    response.json(fallback)
  }
})

app.listen(port, () => {
  console.log(`AI mission server listening on http://localhost:${port}`)
})

async function createJsonCompletion({ messages, temperature, maxTokens }) {
  const result = await client.chat.completions.create({
    model,
    temperature,
    max_tokens: maxTokens,
    response_format: {
      type: 'json_object',
    },
    messages,
  })

  const content = result.choices[0]?.message?.content
  const parsed = parseJsonObject(typeof content === 'string' ? content : '')

  if (!parsed) {
    throw new Error('JSON parse failed.')
  }

  return parsed
}

function parseJsonObject(value) {
  if (!value || typeof value !== 'string') {
    return null
  }

  const withoutFence = value.replace(/```json|```/g, '').trim()
  const firstBrace = withoutFence.indexOf('{')
  const lastBrace = withoutFence.lastIndexOf('}')

  if (firstBrace === -1 || lastBrace === -1) {
    return null
  }

  try {
    return JSON.parse(withoutFence.slice(firstBrace, lastBrace + 1))
  } catch {
    return null
  }
}

function normalizeReaction(input) {
  return {
    text: clampText(String(input.text ?? '舰桥在线，任务数据已经更新。'), 42),
    mood: normalizeEnum(
      input.mood,
      ['watchful', 'delighted', 'supportive', 'alert', 'analytical'],
      'supportive',
    ),
    animation: normalizeEnum(
      input.animation,
      ['idle', 'pulse', 'celebrate', 'scan', 'console'],
      'pulse',
    ),
    priority: normalizeEnum(input.priority, ['low', 'medium', 'high'], 'medium'),
    speak: input.speak !== false,
    source: 'live',
  }
}

function normalizeFinale(input) {
  return {
    title: clampText(String(input.title ?? '轨道侦察官'), 16),
    summary: clampText(
      String(input.summary ?? '你已经完成本轮星舰任务，舰桥记录下了你的判断节奏与科学理解能力。'),
      80,
    ),
    badgeStyle: normalizeEnum(input.badgeStyle, ['nova', 'aurora', 'ember'], 'aurora'),
    source: 'live',
  }
}

function normalizeQuestion(input, payload) {
  const fallback = buildFallbackQuestion(payload)
  const choices = normalizeChoices(input?.choices, fallback.choices)
  const correctIdCandidate = String(input?.correctId ?? fallback.correctId)
  const correctId = choices.some((choice) => choice.id === correctIdCandidate)
    ? correctIdCandidate
    : choices[0].id

  return {
    id: clampId(String(input?.id ?? fallback.id)),
    topic: clampText(String(input?.topic ?? fallback.topic), 20),
    prompt: clampText(String(input?.prompt ?? fallback.prompt), 44),
    choices,
    correctId,
    rewardType: normalizeRewardType(input?.rewardType ?? fallback.rewardType),
    rewardValue: normalizeRewardValue(input?.rewardValue, fallback.rewardValue),
    correctInsight: clampText(String(input?.correctInsight ?? fallback.correctInsight), 140),
    wrongExplanation: clampText(String(input?.wrongExplanation ?? fallback.wrongExplanation), 140),
    source: 'live',
  }
}

function normalizeChoices(inputChoices, fallbackChoices) {
  const source =
    Array.isArray(inputChoices) && inputChoices.length >= 3 ? inputChoices : fallbackChoices
  const seen = new Set()
  const normalized = []

  source.forEach((choice, index) => {
    const fallback =
      fallbackChoices[index] ?? fallbackChoices[0] ?? { id: `choice${index + 1}`, label: `选项${index + 1}` }
    const id = clampId(String(choice?.id ?? fallback.id ?? `choice${index + 1}`)) || `choice${index + 1}`
    const uniqueId = seen.has(id) ? `${id}${index + 1}` : id
    seen.add(uniqueId)

    normalized.push({
      id: uniqueId,
      label: clampText(String(choice?.label ?? fallback.label ?? `选项${index + 1}`), 18),
    })
  })

  while (normalized.length < 3) {
    normalized.push({
      id: `choice${normalized.length + 1}`,
      label: `选项${normalized.length + 1}`,
    })
  }

  return normalized.slice(0, 3)
}

function clampId(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
}

function normalizeEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

function normalizeRewardType(value) {
  if (value === 'ammo') {
    return 'weapon'
  }

  return normalizeEnum(value, ['weapon', 'shield', 'overdrive'], 'weapon')
}

function normalizeRewardValue(value, fallback) {
  const parsed = Number(value)
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.round(parsed)
  }

  return Math.max(1, Math.round(Number(fallback) || 1))
}

function clampText(text, maxLength) {
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`
}

function safeText(value, maxLength, fallback) {
  if (typeof value !== 'string') {
    return fallback
  }

  const trimmed = value.trim()
  return trimmed ? clampText(trimmed, maxLength) : fallback
}

function sanitizeStage(input) {
  return {
    id: safeText(input?.id, 32, 'unknown-stage'),
    bossName: safeText(input?.bossName, 24, '机械 Boss'),
    bossTitle: safeText(input?.bossTitle, 24, '轨道拦截战'),
    currentStage: Number(input?.currentStage) || 1,
  }
}

function sanitizeSession(input) {
  return {
    score: Number(input?.score) || 0,
    combo: Number(input?.combo) || 0,
    mistakes: Number(input?.mistakes) || 0,
    difficulty: safeText(input?.difficulty, 16, 'adaptive'),
  }
}

function sanitizeSeed(input) {
  const fallbackChoices = [
    { id: 'option-a', label: '选项 A' },
    { id: 'option-b', label: '选项 B' },
    { id: 'option-c', label: '选项 C' },
  ]

  const choices =
    Array.isArray(input?.choices) && input.choices.length > 0
      ? input.choices.map((choice, index) => ({
          id: clampId(String(choice?.id ?? `option-${index + 1}`)) || `option-${index + 1}`,
          label: safeText(choice?.label, 18, `选项 ${index + 1}`),
        }))
      : fallbackChoices

  return {
    id: clampId(String(input?.id ?? 'fallback-seed')) || 'fallback-seed',
    topic: safeText(input?.topic, 18, '科学知识'),
    prompt: safeText(input?.prompt, 40, '请选择最合适的答案。'),
    correctId: clampId(String(input?.correctId ?? choices[0]?.id ?? 'option-a')) || 'option-a',
    rewardType: normalizeRewardType(input?.rewardType ?? input?.reward ?? 'weapon'),
    rewardValue: normalizeRewardValue(input?.rewardValue, 1),
    supplement: safeText(
      input?.correctInsight ?? input?.supplement,
      140,
      '回答正确。你已经抓住这道题的关键科学线索，系统会把正确知识转化成更稳定的推进优势。',
    ),
    explanation: safeText(
      input?.wrongExplanation ?? input?.explanation,
      140,
      '这次判断偏离了关键线索，但原因已经被标记出来。先理解哪里出错，再用新的思路重新作答。',
    ),
    choices: normalizeChoices(choices, fallbackChoices),
  }
}

function buildFallbackReaction(event, session) {
  if (!event || !session) {
    return {
      text: '舰桥在线，任务数据正在同步。',
      mood: 'watchful',
      animation: 'idle',
      priority: 'medium',
      speak: true,
      source: 'fallback',
    }
  }

  if (event.isCorrect && event.combo >= 2) {
    return {
      text: '连续判断稳定，舰桥已经为你点亮更高强度火力。',
      mood: 'delighted',
      animation: 'celebrate',
      priority: 'high',
      speak: true,
      source: 'fallback',
    }
  }

  if (event.isCorrect) {
    return {
      text: '回答有效，主航线已经被重新校准。',
      mood: 'supportive',
      animation: 'pulse',
      priority: 'medium',
      speak: true,
      source: 'fallback',
    }
  }

  if (session.mistakes >= 2) {
    return {
      text: '别急，先抓最稳定的线索，再推进下一轮。',
      mood: 'analytical',
      animation: 'scan',
      priority: 'high',
      speak: true,
      source: 'fallback',
    }
  }

  return {
    text: '这次偏离了目标，但修正路径已经被记录。',
    mood: 'alert',
    animation: 'console',
    priority: 'medium',
    speak: true,
    source: 'fallback',
  }
}

function buildFallbackFinale(session) {
  if (!session) {
    return {
      title: '新星访客',
      summary: '舰桥已经记录下你的第一次任务档案，下一轮可以继续提升火力与判断节奏。',
      badgeStyle: 'ember',
      source: 'fallback',
    }
  }

  if (session.score >= 320) {
    return {
      title: '超新星指挥官',
      summary: '你以高准确率和稳定节奏重建航线，是今天舰桥里最亮眼的任务执行者。',
      badgeStyle: 'nova',
      source: 'fallback',
    }
  }

  if (session.score >= 220) {
    return {
      title: '轨道侦察官',
      summary: '你的观察和修正都很出色，已经具备独立完成深空巡航任务的潜力。',
      badgeStyle: 'aurora',
      source: 'fallback',
    }
  }

  return {
    title: '引擎校准员',
    summary: '你已经掌握星舰任务的关键节奏，再来一轮就能晋升为正式指挥官。',
    badgeStyle: 'ember',
    source: 'fallback',
  }
}

function buildFallbackQuestion(payload) {
  const stage = sanitizeStage(payload?.stage)
  const seed = sanitizeSeed(payload?.seed)

  return {
    id: seed.id || `${stage.id}-question`,
    topic: seed.topic,
    prompt: seed.prompt,
    choices: seed.choices,
    correctId: seed.correctId,
    rewardType: seed.rewardType,
    rewardValue: seed.rewardValue,
    correctInsight: seed.supplement,
    wrongExplanation: seed.explanation,
    source: 'fallback',
  }
}
