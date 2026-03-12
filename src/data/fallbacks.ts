import type { KnowledgeWave } from './stages'
import type {
  AiReaction,
  BadgeStyle,
  FinaleProfile,
  GameEvent,
  MissionQuestion,
  RewardKind,
  SessionState,
} from '../types/game'

const clamp = (value: string, maxLength: number) =>
  value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`

const rewardMap: Record<KnowledgeWave['reward'], RewardKind> = {
  ammo: 'weapon',
  shield: 'shield',
  overdrive: 'overdrive',
}

const getMoodFromEvent = (event: GameEvent, session: SessionState): AiReaction => {
  if (event.isCorrect && event.combo >= 2) {
    return {
      text: '连续判断稳定，舰桥准备把下一轮火力再抬一级。',
      mood: 'delighted',
      animation: 'celebrate',
      priority: 'high',
      speak: true,
      source: 'fallback',
    }
  }

  if (event.isCorrect) {
    return {
      text: '回答有效，星舰武器回路已经重新校准。',
      mood: 'supportive',
      animation: 'pulse',
      priority: 'medium',
      speak: true,
      source: 'fallback',
    }
  }

  if (session.mistakes >= 2) {
    return {
      text: '别急，先抓住最直接的科学线索，再推进下一轮。',
      mood: 'analytical',
      animation: 'scan',
      priority: 'high',
      speak: true,
      source: 'fallback',
    }
  }

  return {
    text: '这次偏离了正确思路，但舰桥已经帮你记录误差。',
    mood: 'alert',
    animation: 'console',
    priority: 'medium',
    speak: true,
    source: 'fallback',
  }
}

export function buildFallbackQuestion(wave: KnowledgeWave): MissionQuestion {
  return {
    id: wave.id,
    topic: wave.topic,
    prompt: wave.prompt,
    choices: wave.choices.map((choice) => ({
      id: choice.id,
      label: choice.label,
    })),
    correctId: wave.correctId,
    rewardType: rewardMap[wave.reward],
    rewardValue: wave.rewardValue,
    correctInsight: wave.supplement,
    wrongExplanation: wave.explanation,
    source: 'fallback',
  }
}

export function getFallbackReaction(
  event: GameEvent,
  session: SessionState,
  topicCarrier: { topic: string },
): AiReaction {
  const fallback = getMoodFromEvent(event, session)
  const topicLead = `${topicCarrier.topic}已同步。`

  return {
    ...fallback,
    text: clamp(`${topicLead}${fallback.text}`, 42),
  }
}

const getBadgeStyle = (session: SessionState): BadgeStyle => {
  if (session.score >= 360) {
    return 'nova'
  }

  if (session.score >= 240) {
    return 'aurora'
  }

  return 'ember'
}

export function getFallbackFinale(session: SessionState): FinaleProfile {
  if (session.score >= 360) {
    return {
      title: '超新星指挥官',
      summary: '你在连续判断、战斗节奏和知识吸收上都非常稳定，已经具备馆长级别的深空任务执行力。',
      badgeStyle: 'nova',
      source: 'fallback',
    }
  }

  if (session.score >= 240) {
    return {
      title: '轨道侦察官',
      summary: '你的判断速度和修正能力都很出色，已经能独立完成多段式的星舰拦截任务。',
      badgeStyle: 'aurora',
      source: 'fallback',
    }
  }

  return {
    title: '引擎校准员',
    summary: '你已经掌握这台星舰的核心节奏，再打一轮，很快就能晋升成正式指挥官。',
    badgeStyle: getBadgeStyle(session),
    source: 'fallback',
  }
}
