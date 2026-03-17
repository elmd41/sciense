import type { QuestionResolution } from '../types/game'
import {
  beginBossAttack,
  getBossEnrageThreshold,
  getBossFireCooldown,
  spawnBossPattern,
  updateBossMovement,
} from './bossPatterns'
import {
  COMBAT_REDEPLOY_MS,
  GAME_HEIGHT,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
} from './config'
import { triggerImpactEffect, updateFeedbackEffects } from './feedback'
import { firePlayerBurst, fireWingmanBurst } from './playerCombat'
import {
  addPulse,
  clamp,
  type EngineCommand,
  getActiveStage,
  getFallbackQuestionSeed,
  getNextQuestionThresholdHp,
  getQuestionGateCount,
  lerp,
  type BossHazard,
  type GameRuntime,
  pushHudMessage,
  round,
  startStage,
} from './runtime'

function beginCombatRedeploy(state: GameRuntime, durationMs = COMBAT_REDEPLOY_MS) {
  state.redeployMs = Math.max(state.redeployMs, durationMs)
  state.player.invulnerableMs = Math.max(state.player.invulnerableMs, durationMs + 260)
  state.player.targetX = state.player.x
  state.player.targetY = state.player.y
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
}

function canOpenStageQuestionNow(state: GameRuntime) {
  return state.stageIntroMs <= 0 && state.redeployMs <= 0
}

function enterQuestionPause(state: GameRuntime, commands: EngineCommand[]) {
  if (state.questionPaused) {
    return
  }

  const seed = state.questionSeedQueue[0] ?? getFallbackQuestionSeed(state)
  if (!seed) {
    return
  }

  state.questionPaused = true
  state.questionLoading = true
  state.questionReason = 'stage'
  state.scene = 'question'
  state.pointerDown = false
  state.player.targetX = state.player.x
  state.player.targetY = state.player.y
  state.redeployMs = 0
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []

  pushHudMessage(state, '知识门开启，答对后可选 1 张强化卡。', 'analytical', 4200)
  commands.push({ type: 'request-question', seed, reason: 'stage' })
}

function clearStage(state: GameRuntime, commands: EngineCommand[]) {
  state.scene = 'stage-clear'
  state.redeployMs = 0
  state.wingmanBeams = []
  state.score += 140 + state.stageIndex * 40
  state.session.score = state.score
  state.stageBanner = `${getActiveStage(state).bossName} 已瓦解`
  state.bannerTimerMs = 2400
  pushHudMessage(state, '战区清空，进入下一阶段。', 'delighted', 4200)
  addPulse(state, state.boss.x, state.boss.y, '#ffc16b', 96)
  triggerImpactEffect(state, '#ffc16b', 260, 260, 14)
  commands.push({ type: 'stage-cleared' })
}

function applyBossDamage(
  state: GameRuntime,
  damage: number,
  x: number,
  y: number,
  commands: EngineCommand[],
) {
  const questionTotal = getQuestionGateCount()
  const hasPendingQuestions = state.questionGateIndex < questionTotal
  const thresholdHp = state.questionTriggerPending ? state.questionTriggerHpFloor : getNextQuestionThresholdHp(state)
  const nextHp = state.boss.hp - damage
  const enrageThreshold = state.boss.maxHp * getBossEnrageThreshold(state)

  if (hasPendingQuestions && (state.questionTriggerPending || nextHp <= thresholdHp)) {
    const gateFloor = state.questionTriggerPending ? state.questionTriggerHpFloor : thresholdHp
    const overflowDamage = Math.max(0, gateFloor - nextHp)
    state.boss.hp = Math.max(gateFloor, 1)
    state.boss.hitFlashMs = 140
    state.questionTriggerPending = true
    state.questionTriggerHpFloor = gateFloor
    state.questionOverflowDamage += overflowDamage
    addPulse(state, x, y, '#61f3ff', 26 + damage * 0.8)
    triggerImpactEffect(state, '#61f3ff', 120, 120, 5)
    if (canOpenStageQuestionNow(state)) {
      enterQuestionPause(state, commands)
    }
    return
  }

  state.boss.hp = clamp(nextHp, 0, state.boss.maxHp)
  state.boss.hitFlashMs = 140
  if (!state.boss.enraged && state.boss.hp > 0 && state.boss.hp <= enrageThreshold) {
    state.boss.enraged = true
    state.stageBanner = `${getActiveStage(state).bossName} 狂暴`
    state.bannerTimerMs = 1800
    pushHudMessage(state, 'Boss 狂暴，火力升级。', 'alert', 3600)
    triggerImpactEffect(state, '#ffc16b', 220, 200, 10)
  }
  addPulse(state, x, y, '#61f3ff', 26 + damage * 0.8)
  triggerImpactEffect(state, '#61f3ff', 110, 110, 4)

  if (!hasPendingQuestions && state.boss.hp <= 0) {
    clearStage(state, commands)
  }
}

function failMission(state: GameRuntime, reasonText: string) {
  state.scene = 'game-over'
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.redeployMs = 0
  state.stageIntroMs = 0
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
  state.player.hitFlashMs = 320
  state.stageBanner = '任务中断'
  state.bannerTimerMs = 2200
  pushHudMessage(state, reasonText, 'alert', 3600)
}

function hurtPlayer(
  state: GameRuntime,
  damage: number,
  reasonText: string,
) {
  if (state.player.invulnerableMs > 0 || state.scene !== 'battle') {
    return
  }

  state.player.hp = clamp(state.player.hp - damage, 0, state.player.maxHp)
  state.player.hitFlashMs = 260
  state.player.invulnerableMs = 900
  state.session.combo = 0
  state.session.difficulty = 'focus'
  addPulse(state, state.player.x, state.player.y, '#ff8f6a', 30)
  triggerImpactEffect(state, '#ff8f6a', 220, 240, 9)

  if (state.player.hp <= 0) {
    failMission(state, '机体坠毁，本轮任务结束。')
    return
  }

  pushHudMessage(state, reasonText, 'alert', 3200)
}

function pointToSegmentDistanceSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  if (dx === 0 && dy === 0) {
    const ddx = px - x1
    const ddy = py - y1
    return ddx * ddx + ddy * ddy
  }

  const t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy), 0, 1)
  const cx = x1 + dx * t
  const cy = y1 + dy * t
  const ddx = px - cx
  const ddy = py - cy
  return ddx * ddx + ddy * ddy
}

function collidesWithHazard(state: GameRuntime, hazard: BossHazard) {
  if (hazard.kind === 'column') {
    const halfWidth = hazard.width / 2
    const top = hazard.y
    const bottom = hazard.y + (hazard.height ?? 0)
    const nearestX = clamp(state.player.x, hazard.x - halfWidth, hazard.x + halfWidth)
    const nearestY = clamp(state.player.y, top, bottom)
    const dx = state.player.x - nearestX
    const dy = state.player.y - nearestY
    return dx * dx + dy * dy <= state.player.r * state.player.r
  }

  return pointToSegmentDistanceSq(
    state.player.x,
    state.player.y,
    hazard.x,
    hazard.y,
    hazard.x2 ?? hazard.x,
    hazard.y2 ?? hazard.y,
  ) <= (state.player.r + hazard.width * 0.5) * (state.player.r + hazard.width * 0.5)
}

function updateBossHazards(state: GameRuntime, dtMs: number) {
  const nextHazards: BossHazard[] = []

  for (const hazard of state.bossHazards) {
    hazard.ttlMs -= dtMs
    if (hazard.ttlMs <= 0) {
      continue
    }

    if (collidesWithHazard(state, hazard)) {
      hurtPlayer(
        state,
        hazard.damage,
        hazard.kind === 'beam' ? 'Boss 光束切入机体。' : 'Boss 压制区命中机体。',
      )
    }

    if (state.scene !== 'battle') {
      state.bossHazards = []
      return
    }

    nextHazards.push(hazard)
  }

  state.bossHazards = nextHazards
}

function updateBattle(state: GameRuntime, dtMs: number): EngineCommand[] {
  const commands: EngineCommand[] = []
  const dt = dtMs / 1000

  state.stageElapsedMs += dtMs

  state.player.x = lerp(state.player.x, state.player.targetX, 0.24)
  state.player.y = lerp(state.player.y, state.player.targetY, 0.24)
  state.player.x = clamp(state.player.x, PLAYER_MIN_X, PLAYER_MAX_X)
  state.player.y = clamp(state.player.y, PLAYER_MIN_Y, PLAYER_MAX_Y)

  const calmWindowActive = state.stageIntroMs > 0 || state.redeployMs > 0

  state.player.fireCooldownMs -= dtMs
  state.player.wingmanFireCooldownMs -= dtMs
  if (!calmWindowActive && state.player.fireCooldownMs <= 0) {
    firePlayerBurst(state)
  }
  if (!calmWindowActive && state.player.wingmanFireCooldownMs <= 0) {
    const wingmanBeams = fireWingmanBurst(state)
    wingmanBeams.forEach((beam) => {
      applyBossDamage(state, beam.damage, beam.x2, beam.y2, commands)
    })
  }

  updateBossMovement(
    state,
    state.stageIntroMs > 0 ? dt * 0.45 : state.redeployMs > 0 ? dt * 0.62 : dt,
  )

  if (!calmWindowActive && state.boss.telegraphMs > 0) {
    state.boss.telegraphMs = Math.max(0, state.boss.telegraphMs - dtMs)
    if (state.boss.telegraphMs === 0) {
      spawnBossPattern(state)
      triggerImpactEffect(
        state,
        getActiveStage(state).accent,
        170,
        state.stageIndex === 2 ? 220 : 180,
        state.stageIndex === 2 ? 10 : 8,
      )
      state.boss.telegraphKind = null
      state.boss.telegraphTotalMs = 0
      state.boss.fireCooldownMs = getBossFireCooldown(state)
    }
  } else if (!calmWindowActive) {
    state.boss.fireCooldownMs -= dtMs
    if (state.boss.fireCooldownMs <= 0) {
      beginBossAttack(state)
    }
  }

  state.bullets = state.bullets.filter((bullet) => {
    bullet.x += bullet.vx * dt
    bullet.y += bullet.vy * dt
    bullet.ttlMs -= dtMs

    if (bullet.owner === 'player') {
      const dx = bullet.x - state.boss.x
      const dy = bullet.y - state.boss.y
      const hitRadius = state.boss.r + bullet.r

      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        applyBossDamage(state, bullet.damage, bullet.x, bullet.y, commands)
        return false
      }
    }

    if (bullet.owner === 'boss') {
      const dx = bullet.x - state.player.x
      const dy = bullet.y - state.player.y
      const hitRadius = state.player.r + bullet.r
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        hurtPlayer(state, bullet.damage, '机械弹幕击中机体。')
        return false
      }
    }

    return (
      bullet.ttlMs > 0 &&
      bullet.x > -80 &&
      bullet.x < 1680 &&
      bullet.y > -120 &&
      bullet.y < GAME_HEIGHT + 120
    )
  })

  updateBossHazards(state, dtMs)

  if (state.questionTriggerPending && canOpenStageQuestionNow(state)) {
    enterQuestionPause(state, commands)
  }

  return commands
}

export function updateGame(state: GameRuntime, dtMs: number): EngineCommand[] {
  state.clockMs += dtMs

  state.stars.forEach((star) => {
    star.y += star.speed * (dtMs / 1000)
    if (star.y > GAME_HEIGHT + 30) {
      star.y = -20
      star.x = Math.random() * 1600
    }
  })

  state.pulses = state.pulses.filter((pulse) => {
    pulse.radius += pulse.growth * (dtMs / 1000)
    pulse.alpha -= dtMs / 900
    return pulse.alpha > 0
  })

  state.wingmanBeams = state.wingmanBeams.filter((beam) => {
    beam.ttlMs = Math.max(0, beam.ttlMs - dtMs)
    return beam.ttlMs > 0
  })

  state.player.overdriveMs = Math.max(0, state.player.overdriveMs - dtMs)
  state.player.hitFlashMs = Math.max(0, state.player.hitFlashMs - dtMs)
  state.player.invulnerableMs = Math.max(0, state.player.invulnerableMs - dtMs)
  state.player.wingmanFireCooldownMs = Math.max(0, state.player.wingmanFireCooldownMs - dtMs)
  state.stageIntroMs = Math.max(0, state.stageIntroMs - dtMs)
  state.redeployMs = Math.max(0, state.redeployMs - dtMs)
  state.boss.hitFlashMs = Math.max(0, state.boss.hitFlashMs - dtMs)
  state.bannerTimerMs = Math.max(0, state.bannerTimerMs - dtMs)
  state.hudMessage.ttlMs = Math.max(0, state.hudMessage.ttlMs - dtMs)
  updateFeedbackEffects(state, dtMs)

  if (state.scene === 'battle') {
    return updateBattle(state, dtMs)
  }

  return []
}

export function applyQuestionResolution(
  state: GameRuntime,
  resolution: QuestionResolution,
  grantReward = resolution.isCorrect,
) {
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.player.hitFlashMs = 0

  state.session.answeredCount += 1
  state.questionGateIndex += 1
  const carriedBossDamage = state.questionOverflowDamage
  state.questionOverflowDamage = 0
  state.questionTriggerPending = false
  state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)

  if (!resolution.isCorrect || !grantReward) {
    state.session.combo = 0
    state.session.mistakes += 1
    state.session.difficulty = 'focus'
    state.score = Math.max(0, state.score - 12)
    state.session.score = state.score
    addPulse(state, state.player.x, state.player.y, '#ff8f6a', 42)
    triggerImpactEffect(state, '#ff8f6a', 200, 120, 6)
    state.stageBanner = '强化失效'
    state.bannerTimerMs = 1400
    pushHudMessage(state, '强化失效', 'alert', 2200)
    beginCombatRedeploy(state)
    state.scene = 'battle'

    if (carriedBossDamage > 0) {
      state.boss.hp = clamp(state.boss.hp - carriedBossDamage, 0, state.boss.maxHp)
      if (state.questionGateIndex < getQuestionGateCount() && state.boss.hp <= getNextQuestionThresholdHp(state)) {
        state.questionTriggerPending = true
        state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
      }
    }

    if (state.questionGateIndex >= getQuestionGateCount() && state.boss.hp <= 0) {
      clearStage(state, [])
    }
    return
  }

  state.session.combo += 1
  state.session.maxCombo = Math.max(state.session.maxCombo, state.session.combo)
  state.session.correctCount += 1
  state.session.difficulty = state.session.combo >= 2 ? 'boost' : 'adaptive'
  state.score += 80 + state.session.combo * 16
  state.session.score = state.score
  addPulse(state, state.player.x, state.player.y, '#61f3ff', 48)
  triggerImpactEffect(state, '#61f3ff', 180, 110, 4)
  beginCombatRedeploy(state)
  state.scene = 'battle'

  if (carriedBossDamage > 0) {
    state.boss.hp = clamp(state.boss.hp - carriedBossDamage, 0, state.boss.maxHp)
    if (state.questionGateIndex < getQuestionGateCount() && state.boss.hp <= getNextQuestionThresholdHp(state)) {
      state.questionTriggerPending = true
      state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
    }
  }

  if (state.questionGateIndex >= getQuestionGateCount() && state.boss.hp <= 0) {
    clearStage(state, [])
  }
}

export function continueAfterStageClear(state: GameRuntime) {
  if (state.stageIndex + 1 < 3) {
    startStage(state, state.stageIndex + 1, false)
  } else {
    state.scene = 'finale'
  }
}

export function buildAnswerEvent(
  state: GameRuntime,
  questionId: string,
  isCorrect: boolean,
  responseTimeMs: number,
  topic: string,
) {
  return {
    eventType: 'answer_submitted' as const,
    questionId,
    isCorrect,
    responseTimeMs: round(responseTimeMs),
    combo: state.session.combo,
    mistakes: state.session.mistakes,
    topic,
  }
}
