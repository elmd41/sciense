import type { QuestionResolution } from '../types/game'
import {
  clearCombatFeedback,
  highlightHudStat,
  pushFloatingLabel,
  spawnBossImpact,
  spawnPlayerBurst,
  syncWingmanChargeAnchors,
  startWingmanCharges,
  updateCombatFeedback,
  updateWingmanChargeTargets,
} from './battleFeedback'
import {
  beginBossAttack,
  getBossFireCooldown,
  spawnBossPattern,
  updateBossMovement,
} from './bossPatterns'
import {
  fireReadyEnemyDrones,
  tryDamageEnemyDrone,
  updateEnemyDrones,
  updateLightningTargets,
} from './bossStage3'
import {
  applyBossPhaseOverflow,
  collectBossPhaseOverflowDamage,
  getBossDesperationThreshold,
  isBossActionLocked,
  maybeStartOpeningTaunt,
  queueBossDesperation,
  resetBossDialogue,
} from './bossPhase'
import {
  COMBAT_REDEPLOY_MS,
  GAME_HEIGHT,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
  STAGE_QUESTION_START_DELAY_MS,
} from './config'
import { triggerImpactEffect, updateFeedbackEffects } from './feedback'
import { getWingmanBeamDamage } from './playerBuild'
import {
  firePlayerBurst,
  getWingmanWorldSlots,
  releaseWingmanCharge,
  WINGMAN_FIRE_COOLDOWN_MS,
} from './playerCombat'
import {
  addPulse,
  clamp,
  type EngineCommand,
  getActiveStage,
  getFallbackQuestionSeed,
  getNextQuestionGateType,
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
  state.lightningTargets = []
  clearCombatFeedback(state.feedback)
}

function canOpenStageQuestionNow(state: GameRuntime) {
  return (
    state.stageIntroMs <= 0 &&
    state.redeployMs <= 0 &&
    state.boss.phasePauseMs <= 0 &&
    !state.bossDialogue.visible &&
    state.boss.pendingPhaseBreak === null
  )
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
  state.lightningTargets = []
  clearCombatFeedback(state.feedback)
  resetBossDialogue(state)

  pushHudMessage(state, '知识门开启，答对后可选 1 张强化卡。', 'analytical', 4200)
  commands.push({ type: 'request-question', seed, reason: 'stage' })
}

function clearStage(state: GameRuntime, commands: EngineCommand[]) {
  state.scene = 'stage-clear'
  state.redeployMs = 0
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
  state.enemyDrones = []
  state.lightningTargets = []
  state.score += 140 + state.stageIndex * 40
  state.session.score = state.score
  clearCombatFeedback(state.feedback)
  resetBossDialogue(state)
  state.stageBanner = `${getActiveStage(state).bossName} 已瓦解`
  state.bannerTimerMs = 2400
  pushHudMessage(state, '战区清空，进入下一阶段。', 'delighted', 4200)
  addPulse(state, state.boss.x, state.boss.y, '#ffc16b', 96)
  triggerImpactEffect(state, '#ffc16b', 260, 260, 14)
  commands.push({ type: 'stage-cleared' })
}

function applyCarriedBossDamage(state: GameRuntime, damage: number) {
  if (damage <= 0 || state.boss.hp <= 0) {
    return
  }

  const questionTotal = getQuestionGateCount()
  const hasPendingQuestions = state.questionGateIndex < questionTotal
  const nextGateType = getNextQuestionGateType(state)
  const thresholdHp = getNextQuestionThresholdHp(state)
  const nextHp = state.boss.hp - damage

  if (hasPendingQuestions && nextGateType === 'hp' && nextHp <= thresholdHp) {
    const overflowDamage = Math.max(0, thresholdHp - nextHp)
    state.boss.hp = Math.max(thresholdHp, 1)
    state.questionTriggerPending = true
    state.questionTriggerHpFloor = thresholdHp
    state.questionOverflowDamage += overflowDamage
    return
  }

  const desperationThreshold = state.boss.maxHp * getBossDesperationThreshold(state)
  if (state.boss.phase === 'base' && state.boss.pendingPhaseBreak === null && nextHp <= desperationThreshold) {
    const overflowDamage = Math.max(0, desperationThreshold - nextHp)
    state.boss.hp = Math.max(desperationThreshold, 1)
    state.boss.hitFlashMs = 140
    queueBossDesperation(state, overflowDamage)
    return
  }

  if (state.boss.pendingPhaseBreak === 'desperation') {
    state.boss.phaseOverflowDamage += damage
    return
  }

  state.boss.hp = clamp(nextHp, 0, state.boss.maxHp)
}

function applyBossDamage(
  state: GameRuntime,
  damage: number,
  x: number,
  y: number,
  commands: EngineCommand[],
  options?: {
    accent?: string
    strong?: boolean
    labelText?: string
  },
) {
  const accent = options?.accent ?? '#61f3ff'
  const strong = options?.strong ?? false
  const questionTotal = getQuestionGateCount()
  const hasPendingQuestions = state.questionGateIndex < questionTotal
  const nextGateType = getNextQuestionGateType(state)
  const thresholdHp = state.questionTriggerPending ? state.questionTriggerHpFloor : getNextQuestionThresholdHp(state)
  const nextHp = state.boss.hp - damage
  const desperationThreshold = state.boss.maxHp * getBossDesperationThreshold(state)

  spawnBossImpact(state.feedback, {
    x,
    y,
    accent,
    radius: strong ? 42 : 28,
    strong,
  })
  highlightHudStat(state.feedback, {
    key: 'boss',
    accent,
    ttlMs: strong ? 1200 : 720,
  })
  if (options?.labelText) {
    pushFloatingLabel(state.feedback, {
      x,
      y: y - 16,
      text: options.labelText,
      accent,
      ttlMs: 980,
      rise: 46,
      emphasis: 'strong',
    })
  }

  if (state.boss.pendingPhaseBreak === 'desperation') {
    state.boss.phaseOverflowDamage += damage
    addPulse(state, x, y, accent, 26 + damage * 0.8)
    triggerImpactEffect(state, accent, strong ? 170 : 120, strong ? 150 : 120, strong ? 7 : 5)
    return
  }

  if (hasPendingQuestions && nextGateType === 'hp' && (state.questionTriggerPending || nextHp <= thresholdHp)) {
    const gateFloor = state.questionTriggerPending ? state.questionTriggerHpFloor : thresholdHp
    const overflowDamage = Math.max(0, gateFloor - nextHp)
    state.boss.hp = Math.max(gateFloor, 1)
    state.boss.hitFlashMs = 140
    state.questionTriggerPending = true
    state.questionTriggerHpFloor = gateFloor
    state.questionOverflowDamage += overflowDamage
    addPulse(state, x, y, accent, 26 + damage * 0.8)
    triggerImpactEffect(state, accent, strong ? 170 : 120, strong ? 150 : 120, strong ? 7 : 5)
    if (canOpenStageQuestionNow(state)) {
      enterQuestionPause(state, commands)
    }
    return
  }

  if (state.boss.phase === 'base' && state.boss.hp > 0 && nextHp <= desperationThreshold) {
    const overflowDamage = Math.max(0, desperationThreshold - nextHp)
    state.boss.hp = Math.max(desperationThreshold, 1)
    state.boss.hitFlashMs = 140
    queueBossDesperation(state, overflowDamage)
    addPulse(state, x, y, accent, 26 + damage * 0.8)
    triggerImpactEffect(state, accent, strong ? 170 : 120, strong ? 150 : 120, strong ? 7 : 5)
    return
  }

  state.boss.hp = clamp(nextHp, 0, state.boss.maxHp)
  state.boss.hitFlashMs = 140
  addPulse(state, x, y, accent, 26 + damage * 0.8)
  triggerImpactEffect(state, accent, strong ? 150 : 110, strong ? 130 : 110, strong ? 6 : 4)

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
  state.enemyDrones = []
  state.lightningTargets = []
  clearCombatFeedback(state.feedback)
  resetBossDialogue(state)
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

  const previousHp = state.player.hp
  state.player.hp = clamp(state.player.hp - damage, 0, state.player.maxHp)
  state.player.hitFlashMs = 260
  state.player.invulnerableMs = 900
  state.session.combo = 0
  state.session.difficulty = 'focus'
  addPulse(state, state.player.x, state.player.y, '#ff8f6a', 30)
  triggerImpactEffect(state, '#ff8f6a', 220, 240, 9)
  highlightHudStat(state.feedback, {
    key: 'hp',
    accent: '#ff8f6a',
    ttlMs: 920,
    fromValue: previousHp,
    toValue: state.player.hp,
    fromSecondary: state.player.maxHp,
    toSecondary: state.player.maxHp,
  })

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
    hazard.delayMs = Math.max(0, (hazard.delayMs ?? 0) - dtMs)
    if ((hazard.delayMs ?? 0) > 0) {
      nextHazards.push(hazard)
      continue
    }

    if ((hazard.vx ?? 0) !== 0 || (hazard.vy ?? 0) !== 0) {
      const dx = (hazard.vx ?? 0) * (dtMs / 1000)
      const dy = (hazard.vy ?? 0) * (dtMs / 1000)
      hazard.x += dx
      hazard.y += dy
      if (hazard.x2 !== undefined) {
        hazard.x2 += dx
      }
      if (hazard.y2 !== undefined) {
        hazard.y2 += dy
      }
    }

    hazard.ttlMs -= dtMs
    if (hazard.ttlMs <= 0) {
      continue
    }

    if (collidesWithHazard(state, hazard)) {
      hurtPlayer(
        state,
        hazard.damage,
        hazard.style === 'lightning'
          ? '落雷劈中了机体。'
          : hazard.style === 'sweep'
            ? '扫射激光切入机体。'
            : hazard.kind === 'beam'
              ? 'Boss 光束切入机体。'
              : 'Boss 压制区命中机体。',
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

  maybeStartOpeningTaunt(state)

  const playerActionLocked = state.stageIntroMs > 0 || state.redeployMs > 0
  const bossActionLocked = playerActionLocked || isBossActionLocked(state)
  const droneActionUnlocked = !playerActionLocked && state.boss.phasePauseMs <= 0
  if (
    !state.questionTriggerPending &&
    getNextQuestionGateType(state) === 'time' &&
    state.stageElapsedMs >= STAGE_QUESTION_START_DELAY_MS
  ) {
    state.questionTriggerPending = true
    state.questionTriggerHpFloor = 0
  }

  state.player.fireCooldownMs -= dtMs
  state.player.wingmanFireCooldownMs -= dtMs
  if (!playerActionLocked && state.player.fireCooldownMs <= 0) {
    firePlayerBurst(state)
  }
  if (!playerActionLocked && state.player.wingmanFireCooldownMs <= 0 && state.feedback.wingmanCharges.length === 0) {
    const wingmanSlots = getWingmanWorldSlots(state)
    if (wingmanSlots.length === 0) {
      state.player.wingmanFireCooldownMs = WINGMAN_FIRE_COOLDOWN_MS
    } else {
      startWingmanCharges(
        state.feedback,
        wingmanSlots.map((slot) => ({
          sourceId: slot.id,
          x: slot.x,
          y: slot.y,
          targetX: state.boss.x,
          targetY: state.boss.y + 18,
          damage: getWingmanBeamDamage(state.player.build),
          accent: slot.temporary ? '#ffc16b' : '#61f3ff',
          temporary: slot.temporary,
        })),
      )
      state.player.wingmanFireCooldownMs = WINGMAN_FIRE_COOLDOWN_MS
    }
  }

  updateBossMovement(
    state,
    state.stageIntroMs > 0 ? dt * 0.45 : state.redeployMs > 0 ? dt * 0.62 : state.boss.phasePauseMs > 0 ? dt * 0.2 : dt,
  )
  const wingmanSlots = getWingmanWorldSlots(state)
  syncWingmanChargeAnchors(
    state.feedback,
    wingmanSlots.map((slot) => ({
      sourceId: slot.id,
      x: slot.x,
      y: slot.y,
    })),
    state.boss.x,
    state.boss.y + 18,
  )
  updateWingmanChargeTargets(state.feedback, state.boss.x, state.boss.y + 18)
  updateEnemyDrones(state, dtMs)
  if (droneActionUnlocked) {
    fireReadyEnemyDrones(state)
  }

  if (!bossActionLocked && state.boss.telegraphMs > 0) {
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
  } else if (!bossActionLocked) {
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
      const droneHit = tryDamageEnemyDrone(state, bullet.x, bullet.y, bullet.r, bullet.damage)
      if (droneHit) {
        spawnBossImpact(state.feedback, {
          x: droneHit.x,
          y: droneHit.y,
          accent: '#9bfec9',
          radius: droneHit.destroyed ? 34 : 22,
          strong: droneHit.destroyed,
          ttlMs: droneHit.destroyed ? 360 : 260,
        })
        if (droneHit.destroyed) {
          pushFloatingLabel(state.feedback, {
            x: droneHit.x,
            y: droneHit.y - 12,
            text: '小机击落',
            accent: '#9bfec9',
            ttlMs: 900,
            rise: 42,
            emphasis: 'strong',
          })
        }
        return false
      }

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
  updateLightningTargets(state, dtMs)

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

  let commands: EngineCommand[] = []
  if (state.scene === 'battle') {
    commands = updateBattle(state, dtMs)
  }

  const releasedBossOverflow = collectBossPhaseOverflowDamage(state, dtMs)
  if (state.scene === 'battle' && releasedBossOverflow > 0) {
    applyBossPhaseOverflow(state, releasedBossOverflow)
    if (state.questionGateIndex >= getQuestionGateCount() && state.boss.hp <= 0) {
      clearStage(state, commands)
    }
  }

  const resolvedWingmanCharges = updateCombatFeedback(state.feedback, dtMs)
  if (state.scene === 'battle' && resolvedWingmanCharges.length > 0) {
    resolvedWingmanCharges.forEach((charge) => {
      const beam = releaseWingmanCharge(state, charge)
      spawnBossImpact(state.feedback, {
        x: beam.x2,
        y: beam.y2,
        accent: beam.accent,
        radius: beam.temporary ? 48 : 42,
        strong: true,
        ttlMs: 360,
      })
      spawnPlayerBurst(state.feedback, {
        x: beam.x1,
        y: beam.y1 + 20,
        accent: beam.accent,
        radius: beam.temporary ? 96 : 84,
        ttlMs: 340,
      })
      applyBossDamage(state, beam.damage, beam.x2, beam.y2, commands, {
        accent: beam.accent,
        strong: true,
        labelText: `伴飞激光 ${beam.damage}`,
      })
      triggerImpactEffect(state, beam.accent, 190, 160, 7)
    })
  }

  return commands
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
      applyCarriedBossDamage(state, carriedBossDamage)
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
    applyCarriedBossDamage(state, carriedBossDamage)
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
