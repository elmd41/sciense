import type { QuestionFlowReason, QuestionResolution } from '../types/game'
import {
  beginBossAttack,
  getBossEnrageThreshold,
  getBossFireCooldown,
  spawnBossPattern,
  updateBossMovement,
} from './bossPatterns'
import {
  GAME_HEIGHT,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  QUESTION_GATE_GRACE_MS,
  QUESTION_INTERVAL_MS,
  REVIVE_GRACE_MS,
} from './config'
import { triggerImpactEffect, updateFeedbackEffects } from './feedback'
import {
  addPulse,
  clamp,
  type EngineCommand,
  getActiveStage,
  getBossBarrierFloor,
  getReviveQuestionSeed,
  getStageQuestionSeed,
  type GameRuntime,
  pushHudMessage,
  round,
  startStage,
} from './runtime'

function firePlayerBurst(state: GameRuntime) {
  const overdrive = state.player.overdriveMs > 0
  const weaponLevel = state.player.weaponLevel
  const spread = overdrive
    ? [-0.26, -0.1, 0.1, 0.26]
    : weaponLevel >= 4
      ? [-0.22, -0.07, 0.07, 0.22]
      : weaponLevel === 3
        ? [-0.14, 0, 0.14]
        : weaponLevel === 2
          ? [-0.07, 0.07]
          : [0]
  const damageBase =
    overdrive ? 6 : weaponLevel >= 2 ? 3 : 4

  spread.forEach((angleOffset, index) => {
    const speed = overdrive ? 780 : 620 + weaponLevel * 30
    state.bullets.push({
      x: state.player.x + (index - (spread.length - 1) / 2) * 10,
      y: state.player.y - 36,
      vx: Math.sin(angleOffset) * speed,
      vy: -Math.cos(angleOffset) * speed,
      r: overdrive ? 10 : weaponLevel >= 3 ? 8 : 7,
      damage: damageBase,
      owner: 'player',
      ttlMs: 1700,
      shape: 'pulse',
    })
  })

  state.player.fireCooldownMs =
    overdrive
      ? 96
      : weaponLevel >= 4
        ? 146
        : weaponLevel === 3
          ? 152
          : weaponLevel === 2
            ? 164
            : 176
}

function enterQuestionPause(
  state: GameRuntime,
  commands: EngineCommand[],
  reason: QuestionFlowReason,
) {
  if (state.questionPaused) {
    return
  }

  const seed = reason === 'revive' ? getReviveQuestionSeed(state) : getStageQuestionSeed(state)
  if (!seed) {
    return
  }

  state.questionPaused = true
  state.questionLoading = true
  state.questionReason = reason
  state.scene = 'question'
  state.pointerDown = false

  pushHudMessage(
    state,
    reason === 'revive'
      ? '飞船坠毁，回答紧急问题后可重新升空。'
      : '15 秒知识门已开启，回答后才能继续推进。',
    reason === 'revive' ? 'alert' : 'analytical',
    4200,
  )

  if (reason === 'stage') {
    state.nextQuestionAtMs = Math.max(state.nextQuestionAtMs, state.stageElapsedMs + QUESTION_INTERVAL_MS)
  }

  commands.push({ type: 'request-question', seed, reason })
}

function clearStage(state: GameRuntime, commands: EngineCommand[]) {
  state.scene = 'stage-clear'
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
  const floor = getBossBarrierFloor(state)
  const nextHp = state.boss.hp - damage
  const hasPendingQuestions = state.questionIndex < getActiveStage(state).waves.length
  const gateOpen = state.stageElapsedMs >= state.nextQuestionGateAtMs
  const enrageThreshold = state.boss.maxHp * getBossEnrageThreshold(state)

  if (hasPendingQuestions && nextHp <= 0) {
    state.boss.hp = 1
    state.boss.hitFlashMs = 140
    addPulse(state, x, y, '#61f3ff', 26 + damage * 0.8)
    triggerImpactEffect(state, '#ffc16b', 140, 160, 6)
    enterQuestionPause(state, commands, 'stage')
    return
  }

  if (hasPendingQuestions && gateOpen && nextHp <= floor) {
    state.boss.hp = Math.max(floor, 0)
    state.boss.hitFlashMs = 140
    addPulse(state, x, y, '#61f3ff', 26 + damage * 0.8)
    triggerImpactEffect(state, '#61f3ff', 120, 120, 5)
    enterQuestionPause(state, commands, 'stage')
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

  if (state.questionIndex >= getActiveStage(state).waves.length && state.boss.hp <= 0) {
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

function updateBattle(state: GameRuntime, dtMs: number): EngineCommand[] {
  const commands: EngineCommand[] = []
  const dt = dtMs / 1000

  state.stageElapsedMs += dtMs
  state.player.x += (state.player.targetX - state.player.x) * 0.16
  state.player.x = clamp(state.player.x, PLAYER_MIN_X, PLAYER_MAX_X)

  state.player.fireCooldownMs -= dtMs
  if (state.player.fireCooldownMs <= 0) {
    firePlayerBurst(state)
  }

  updateBossMovement(state, dt)

  if (state.boss.telegraphMs > 0) {
    state.boss.telegraphMs = Math.max(0, state.boss.telegraphMs - dtMs)
    if (state.boss.telegraphMs === 0) {
      spawnBossPattern(state)
      triggerImpactEffect(state, '#ffc16b', 120, 150, 6)
      state.boss.telegraphKind = null
      state.boss.telegraphTotalMs = 0
      state.boss.fireCooldownMs = getBossFireCooldown(state)
    }
  } else {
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

  if (
    state.questionIndex < getActiveStage(state).waves.length &&
    state.stageElapsedMs >= state.nextQuestionAtMs
  ) {
    enterQuestionPause(state, commands, 'stage')
  }

  if (
    state.questionIndex < getActiveStage(state).waves.length &&
    state.stageElapsedMs >= state.nextQuestionGateAtMs &&
    state.boss.hp <= getBossBarrierFloor(state)
  ) {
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
) {
  state.questionPaused = false
  state.questionLoading = false
  state.questionReason = null
  state.player.hitFlashMs = 0

  if (reason === 'revive') {
  state.scene = 'battle'
  state.player.invulnerableMs = 1800
  state.nextQuestionAtMs = Math.max(state.nextQuestionAtMs, state.stageElapsedMs + REVIVE_GRACE_MS)
  state.nextQuestionGateAtMs = Math.max(
    state.nextQuestionGateAtMs,
    state.stageElapsedMs + REVIVE_GRACE_MS,
  )

    if (resolution.isCorrect) {
      state.session.answeredCount += 1
      state.session.correctCount += 1
      state.player.hp = 2
      state.player.weaponLevel = clamp(state.player.weaponLevel + 1, 1, 4)
      state.player.overdriveMs = Math.max(state.player.overdriveMs, 2400)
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

    return
  }

  if (!resolution.isCorrect) {
    state.session.combo = 0
    state.session.mistakes += 1
    state.session.difficulty = 'focus'
    state.score = Math.max(0, state.score - 12)
    state.session.score = state.score
    addPulse(state, state.player.x, state.player.y, '#ff8f6a', 42)
    pushHudMessage(state, resolution.explanation, 'alert', 4600)
    triggerImpactEffect(state, '#ff8f6a', 200, 120, 6)
    state.scene = 'question'
    return
  }

  state.session.answeredCount += 1
  state.questionIndex += 1
  state.nextQuestionAtMs = state.stageElapsedMs + QUESTION_INTERVAL_MS
  state.nextQuestionGateAtMs = state.stageElapsedMs + QUESTION_GATE_GRACE_MS
  state.session.combo += 1
  state.session.maxCombo = Math.max(state.session.maxCombo, state.session.combo)
  state.session.correctCount += 1
  state.session.difficulty = state.session.combo >= 2 ? 'boost' : 'adaptive'
  state.score += 80 + state.session.combo * 16
  state.session.score = state.score

  if (resolution.rewardType === 'weapon') {
    state.player.weaponLevel = clamp(state.player.weaponLevel + 1, 1, 4)
  }

  if (resolution.rewardType === 'shield') {
    state.player.hp = clamp(state.player.hp + resolution.rewardValue, 0, state.player.maxHp)
  }

  if (resolution.rewardType === 'overdrive') {
    state.player.overdriveMs = clamp(state.player.overdriveMs + resolution.rewardValue, 0, 14000)
  }

  addPulse(state, state.player.x, state.player.y, '#61f3ff', 48)
  triggerImpactEffect(state, '#61f3ff', 180, 110, 4)
  state.stageBanner =
    resolution.rewardType === 'weapon'
      ? '火力升级'
      : resolution.rewardType === 'shield'
        ? '生命恢复'
        : '过载启动'
  state.bannerTimerMs = 1400
  pushHudMessage(state, resolution.explanation, 'supportive', 4200)

  if (state.questionIndex >= getActiveStage(state).waves.length && state.boss.hp <= 0) {
    clearStage(state, [])
    return
  }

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
