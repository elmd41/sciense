import type { QuestionFlowReason, QuestionResolution, RewardKind } from '../types/game'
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
  OVERDRIVE_MAX_MS,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
} from './config'
import { triggerImpactEffect, updateFeedbackEffects } from './feedback'
import {
  addPulse,
  clamp,
  type EngineCommand,
  getActiveStage,
  getNextQuestionThresholdHp,
  getPlannedOverdriveValue,
  getRandomQuestionSeed,
  getStageQuestionCount,
  lerp,
  type BossHazard,
  type GameRuntime,
  pushHudMessage,
  round,
  startStage,
} from './runtime'

const NORMAL_FIRE_DAMAGE = 3
const OVERDRIVE_FIRE_DAMAGE = 4
const NORMAL_FIRE_COOLDOWN_MS = 182
const FIREPOWER_STEP_MS = 18
const OVERDRIVE_FIRE_COOLDOWN_MS = 124
function getRewardLabel(rewardType: RewardKind, rewardValue: number) {
  if (rewardType === 'weapon') {
    return '火力模组'
  }
  if (rewardType === 'shield') {
    return `护盾补给 +${rewardValue}`
  }
  return `过载 ${Math.round(rewardValue / 1000)} 秒`
}

function getRemainingStandardRewardSlots(state: GameRuntime) {
  if (state.questionIndex === 0) {
    return 3
  }

  if (state.questionIndex === 1) {
    return 2
  }

  return 1
}

function chooseStandardReward(state: GameRuntime): { rewardType: RewardKind; rewardValue: number } {
  const remainingStandardRewardSlots = getRemainingStandardRewardSlots(state)
  const mustRecoverWeaponFlow =
    state.weaponRewardsGrantedThisStage === 0 && remainingStandardRewardSlots <= 2
  const shouldForceWeapon =
    state.questionIndex === 0 ||
    state.questionIndex === 3 ||
    mustRecoverWeaponFlow ||
    state.player.weaponLevel <= state.stageIndex + 1 ||
    state.player.hp >= state.player.maxHp

  if (shouldForceWeapon) {
    return { rewardType: 'weapon', rewardValue: 1 }
  }

  let shieldBias = state.player.hp <= 1 ? 0.72 : state.player.hp === 2 ? 0.42 : 0.16
  if (state.weaponRewardsGrantedThisStage === 0) {
    shieldBias *= 0.45
  }
  const shouldGrantShield = Math.random() < shieldBias
  return shouldGrantShield
    ? { rewardType: 'shield', rewardValue: 1 }
    : { rewardType: 'weapon', rewardValue: 1 }
}

function planStageReward(state: GameRuntime): { rewardType: RewardKind; rewardValue: number } {
  if (state.questionIndex > 0 && state.questionIndex % 3 === 2) {
    return {
      rewardType: 'overdrive',
      rewardValue: getPlannedOverdriveValue(),
    }
  }

  return chooseStandardReward(state)
}

function firePlayerBurst(state: GameRuntime) {
  const overdrive = state.player.overdriveMs > 0
  const spread = overdrive ? [-0.08, 0.08] : [0]

  spread.forEach((angleOffset, index) => {
    const speed = overdrive ? 760 : 660
    state.bullets.push({
      x: state.player.x + (index - (spread.length - 1) / 2) * 12,
      y: state.player.y - 36,
      vx: Math.sin(angleOffset) * speed,
      vy: -Math.cos(angleOffset) * speed,
      r: overdrive ? 9 : 7,
      damage: overdrive ? OVERDRIVE_FIRE_DAMAGE : NORMAL_FIRE_DAMAGE,
      owner: 'player',
      ttlMs: 1700,
      shape: 'pulse',
    })
  })

  const firepowerReduction = (state.player.weaponLevel - 1) * FIREPOWER_STEP_MS
  state.player.fireCooldownMs = overdrive
    ? OVERDRIVE_FIRE_COOLDOWN_MS
    : Math.max(112, NORMAL_FIRE_COOLDOWN_MS - firepowerReduction)
}

function beginCombatRedeploy(state: GameRuntime, durationMs = COMBAT_REDEPLOY_MS) {
  state.redeployMs = Math.max(state.redeployMs, durationMs)
  state.player.invulnerableMs = Math.max(state.player.invulnerableMs, durationMs + 260)
  state.player.targetX = state.player.x
  state.bullets = []
  state.bossHazards = []
}

function canOpenStageQuestionNow(state: GameRuntime) {
  return state.stageIntroMs <= 0 && state.redeployMs <= 0
}

function enterQuestionPause(
  state: GameRuntime,
  commands: EngineCommand[],
  reason: QuestionFlowReason,
) {
  if (state.questionPaused) {
    return
  }

  const seed = getRandomQuestionSeed(state)
  if (!seed) {
    return
  }

  if (reason === 'stage' && !state.pendingRewardType) {
    const plannedReward = planStageReward(state)
    state.pendingRewardType = plannedReward.rewardType
    state.pendingRewardValue = plannedReward.rewardValue
  }

  state.questionPaused = true
  state.questionLoading = true
  state.questionReason = reason
  state.scene = 'question'
  state.pointerDown = false
  state.player.targetX = state.player.x
  state.redeployMs = 0
  state.bullets = []
  state.bossHazards = []

  pushHudMessage(
    state,
    reason === 'revive'
      ? '飞船坠毁，完成紧急问答后可重新升空。'
      : `知识门已开启，答对即可获得 ${getRewardLabel(state.pendingRewardType ?? 'weapon', state.pendingRewardValue || 1)}。`,
    reason === 'revive' ? 'alert' : 'analytical',
    4200,
  )

  commands.push({ type: 'request-question', seed, reason })
}

function clearStage(state: GameRuntime, commands: EngineCommand[]) {
  state.scene = 'stage-clear'
  state.redeployMs = 0
  state.score += 140 + state.stageIndex * 40
  state.session.score = state.score
  state.stageBanner = `${getActiveStage(state).bossName} 已瓦解`
  state.bannerTimerMs = 2400
  pushHudMessage(state, '机械巨像解体，点击进入下一阶段。', 'delighted', 4200)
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
  const questionTotal = getStageQuestionCount()
  const hasPendingQuestions = state.questionIndex < questionTotal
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
      enterQuestionPause(state, commands, 'stage')
    }
    return
  }

  state.boss.hp = clamp(nextHp, 0, state.boss.maxHp)
  state.boss.hitFlashMs = 140
  if (!state.boss.enraged && state.boss.hp > 0 && state.boss.hp <= enrageThreshold) {
    state.boss.enraged = true
    state.stageBanner = `${getActiveStage(state).bossName} 狂暴`
    state.bannerTimerMs = 1800
    pushHudMessage(state, 'Boss 核心进入狂暴阶段，弹幕模式已升级。', 'alert', 3600)
    triggerImpactEffect(state, '#ffc16b', 220, 200, 10)
  }
  addPulse(state, x, y, '#61f3ff', 26 + damage * 0.8)
  triggerImpactEffect(state, '#61f3ff', 110, 110, 4)

  if (!hasPendingQuestions && state.boss.hp <= 0) {
    clearStage(state, commands)
  }
}

function hurtPlayer(
  state: GameRuntime,
  damage: number,
  reasonText: string,
  commands: EngineCommand[],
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
  pushHudMessage(state, reasonText, 'alert', 3200)

  if (state.player.hp <= 0) {
    enterQuestionPause(state, commands, 'revive')
  }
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

function updateBossHazards(state: GameRuntime, dtMs: number, commands: EngineCommand[]) {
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
        hazard.kind === 'beam' ? 'Boss 光束切入机体，准备紧急复飞。' : 'Boss 压制区命中机体，准备紧急复飞。',
        commands,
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

  state.player.x = lerp(state.player.x, state.player.targetX, 0.16)
  state.player.x = clamp(state.player.x, PLAYER_MIN_X, PLAYER_MAX_X)

  const introActive = state.stageIntroMs > 0
  const redeployActive = state.redeployMs > 0
  const calmWindowActive = introActive || redeployActive

  state.player.fireCooldownMs -= dtMs
  if (!calmWindowActive && state.player.fireCooldownMs <= 0) {
    firePlayerBurst(state)
  }

  updateBossMovement(state, introActive ? dt * 0.45 : redeployActive ? dt * 0.62 : dt)

  if (!calmWindowActive && state.boss.telegraphMs > 0) {
    state.boss.telegraphMs = Math.max(0, state.boss.telegraphMs - dtMs)
    if (state.boss.telegraphMs === 0) {
      spawnBossPattern(state)
      triggerImpactEffect(state, '#ffc16b', 120, 150, 6)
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
      const distanceSq = dx * dx + dy * dy

      if (distanceSq <= hitRadius * hitRadius) {
        hurtPlayer(state, bullet.damage, '机械弹幕击中了机体，准备紧急复飞。', commands)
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

  updateBossHazards(state, dtMs, commands)

  if (state.questionTriggerPending && canOpenStageQuestionNow(state)) {
    enterQuestionPause(state, commands, 'stage')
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

  state.player.overdriveMs = Math.max(0, state.player.overdriveMs - dtMs)
  state.player.hitFlashMs = Math.max(0, state.player.hitFlashMs - dtMs)
  state.player.invulnerableMs = Math.max(0, state.player.invulnerableMs - dtMs)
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
  reason: QuestionFlowReason,
  grantReward = resolution.isCorrect,
) {
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.player.hitFlashMs = 0

  if (reason === 'revive') {
    state.scene = 'battle'
    state.stageIntroMs = 0

    if (resolution.isCorrect) {
      state.session.answeredCount += 1
      state.session.correctCount += 1
      state.player.hp = 2
      state.player.overdriveMs = Math.max(state.player.overdriveMs, 2200)
      state.score += 45
      state.session.score = state.score
      state.stageBanner = '复飞成功'
      state.bannerTimerMs = 1400
      pushHudMessage(state, resolution.explanation, 'supportive', 4400)
      addPulse(state, state.player.x, state.player.y, '#61f3ff', 56)
      triggerImpactEffect(state, '#61f3ff', 160, 120, 4)
    } else {
      state.player.hp = 1
      state.score = Math.max(0, state.score - 10)
      state.session.score = state.score
      state.stageBanner = '低功率复飞'
      state.bannerTimerMs = 1200
      pushHudMessage(state, resolution.explanation, 'alert', 4600)
      addPulse(state, state.player.x, state.player.y, '#ffc16b', 48)
      triggerImpactEffect(state, '#ff8f6a', 180, 130, 5)
    }

    beginCombatRedeploy(state, Math.round(COMBAT_REDEPLOY_MS * 0.85))
    return
  }

  state.session.answeredCount += 1
  state.questionIndex += 1
  const carriedBossDamage = state.questionOverflowDamage
  state.questionOverflowDamage = 0
  state.questionTriggerPending = false
  state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
  state.pendingRewardType = null
  state.pendingRewardValue = 0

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
    pushHudMessage(state, `${resolution.explanation} 本轮强化窗口已关闭。`, 'alert', 4600)
    beginCombatRedeploy(state)
    state.scene = 'battle'

    if (carriedBossDamage > 0) {
      state.boss.hp = clamp(state.boss.hp - carriedBossDamage, 0, state.boss.maxHp)
      if (state.questionIndex < getStageQuestionCount() && state.boss.hp <= getNextQuestionThresholdHp(state)) {
        state.questionTriggerPending = true
        state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
      }
    }

    if (state.questionIndex >= getStageQuestionCount() && state.boss.hp <= 0) {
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

  if (resolution.rewardType === 'weapon') {
    state.player.weaponLevel = clamp(state.player.weaponLevel + resolution.rewardValue, 1, 4)
    state.weaponRewardsGrantedThisStage += 1
  }

  if (resolution.rewardType === 'shield') {
    state.player.hp = clamp(state.player.hp + resolution.rewardValue, 0, state.player.maxHp)
  }

  if (resolution.rewardType === 'overdrive') {
    state.player.overdriveMs = clamp(
      Math.max(state.player.overdriveMs, resolution.rewardValue),
      0,
      OVERDRIVE_MAX_MS,
    )
  }

  addPulse(state, state.player.x, state.player.y, '#61f3ff', 48)
  triggerImpactEffect(
    state,
    resolution.rewardType === 'overdrive' ? '#ffc16b' : '#61f3ff',
    resolution.rewardType === 'overdrive' ? 240 : 180,
    resolution.rewardType === 'overdrive' ? 180 : 110,
    resolution.rewardType === 'overdrive' ? 8 : 4,
  )
  state.stageBanner =
    resolution.rewardType === 'weapon'
      ? '火力强化'
      : resolution.rewardType === 'shield'
        ? '护盾补给'
        : '过载启动'
  state.bannerTimerMs = 1400
  pushHudMessage(
    state,
    resolution.rewardType === 'overdrive'
      ? `${resolution.explanation} 过载火力开启 10 秒。`
      : `${resolution.explanation} 已获得 ${getRewardLabel(resolution.rewardType, resolution.rewardValue)}。`,
    'supportive',
    4200,
  )

  if (carriedBossDamage > 0) {
    state.boss.hp = clamp(state.boss.hp - carriedBossDamage, 0, state.boss.maxHp)
    if (state.questionIndex < getStageQuestionCount() && state.boss.hp <= getNextQuestionThresholdHp(state)) {
      state.questionTriggerPending = true
      state.questionTriggerHpFloor = getNextQuestionThresholdHp(state)
    }
  }

  if (state.questionIndex >= getStageQuestionCount() && state.boss.hp <= 0) {
    clearStage(state, [])
    return
  }

  beginCombatRedeploy(state)
  state.scene = 'battle'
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


