import { playSound } from '../lib/audio'
import { pushAimedBossBullet, pushColumnHazard } from './bossAttackPrimitives'
import {
  GAME_HEIGHT,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
} from './config'
import {
  addPulse,
  clamp,
  getNextQuestionXpTarget,
  getQuestionGateCount,
  lerp,
  type GameRuntime,
  type LightningTarget,
  type StageEnemy,
} from './runtime'

const SCOUT_RADIUS = 20
const FORGE_BUOY_RADIUS = 26
const TERMINAL_RADIUS = 22

const STAGE1_TARGET_SLOTS = [
  { x: 260, y: 226 },
  { x: 520, y: 282 },
  { x: 800, y: 246 },
  { x: 1080, y: 282 },
  { x: 1340, y: 226 },
] as const

const STAGE2_TARGET_SLOTS = [
  { x: 310, y: 248 },
  { x: 548, y: 316 },
  { x: 800, y: 262 },
  { x: 1052, y: 316 },
  { x: 1290, y: 248 },
] as const

const STAGE3_TARGET_SLOTS = [
  { x: 320, y: 238 },
  { x: 640, y: 316 },
  { x: 960, y: 316 },
  { x: 1280, y: 238 },
] as const

function distanceSq(leftX: number, leftY: number, rightX: number, rightY: number) {
  const dx = leftX - rightX
  const dy = leftY - rightY
  return dx * dx + dy * dy
}

function allocEnemyId(state: GameRuntime) {
  return `stage-enemy-${state.stageIndex}-${state.mobSpawned}-${state.clockMs}-${Math.random()
    .toString(36)
    .slice(2, 7)}`
}

export function getStageEnemyLabel(state: GameRuntime) {
  switch (state.stageIndex) {
    case 0:
      return '高速侦察机群'
    case 1:
      return '熔炉浮标阵列'
    default:
      return '终端子机编队'
  }
}

function getStageEnemyCap(state: GameRuntime) {
  switch (state.stageIndex) {
    case 0:
      return 4
    case 1:
      return 3
    default:
      return 4
  }
}

function getStageEnemySpawnCooldownMs(state: GameRuntime) {
  switch (state.stageIndex) {
    case 0:
      return 460
    case 1:
      return 700
    default:
      return 620
  }
}

function getStageEnemyFireCooldownMs(state: GameRuntime) {
  switch (state.stageIndex) {
    case 0:
      return 980 + Math.random() * 420
    case 1:
      return 1480 + Math.random() * 260
    default:
      return 1120 + Math.random() * 360
  }
}

function createScoutEnemy(state: GameRuntime, slot: number): StageEnemy {
  const target = STAGE1_TARGET_SLOTS[slot % STAGE1_TARGET_SLOTS.length] ?? STAGE1_TARGET_SLOTS[0]
  const spawnFromLeft = Math.random() < 0.5
  return {
    id: allocEnemyId(state),
    kind: 'scout',
    x: spawnFromLeft ? PLAYER_MIN_X - 90 : PLAYER_MAX_X + 90,
    y: PLAYER_MIN_Y - 120 - Math.random() * 60,
    targetX: target.x + (Math.random() * 2 - 1) * 46,
    targetY: target.y + (Math.random() * 2 - 1) * 24,
    vx: spawnFromLeft ? 220 : -220,
    vy: 180 + Math.random() * 36,
    r: SCOUT_RADIUS,
    hp: 3,
    maxHp: 3,
    fireCooldownMs: getStageEnemyFireCooldownMs(state),
    entranceMs: 380,
    hitFlashMs: 0,
    slot,
    stageScaled: false,
    patternClockMs: Math.random() * 900,
  }
}

function createForgeBuoy(state: GameRuntime, slot: number): StageEnemy {
  const target = STAGE2_TARGET_SLOTS[slot % STAGE2_TARGET_SLOTS.length] ?? STAGE2_TARGET_SLOTS[0]
  return {
    id: allocEnemyId(state),
    kind: 'forge-buoy',
    x: target.x + (Math.random() * 2 - 1) * 120,
    y: PLAYER_MIN_Y - 130 - Math.random() * 70,
    targetX: target.x,
    targetY: target.y,
    vx: 0,
    vy: 0,
    r: FORGE_BUOY_RADIUS,
    hp: 5,
    maxHp: 5,
    fireCooldownMs: getStageEnemyFireCooldownMs(state),
    entranceMs: 540,
    hitFlashMs: 0,
    slot,
    stageScaled: false,
    patternClockMs: Math.random() * 1100,
  }
}

function createTerminalSubunit(state: GameRuntime, slot: number): StageEnemy {
  const target = STAGE3_TARGET_SLOTS[slot % STAGE3_TARGET_SLOTS.length] ?? STAGE3_TARGET_SLOTS[0]
  const spawnFromLeft = slot % 2 === 0
  return {
    id: allocEnemyId(state),
    kind: 'terminal-subunit',
    x: spawnFromLeft ? PLAYER_MIN_X - 110 : PLAYER_MAX_X + 110,
    y: PLAYER_MIN_Y - 90 - Math.random() * 44,
    targetX: target.x,
    targetY: target.y,
    vx: 0,
    vy: 0,
    r: TERMINAL_RADIUS,
    hp: 4,
    maxHp: 4,
    fireCooldownMs: getStageEnemyFireCooldownMs(state),
    entranceMs: 420,
    hitFlashMs: 0,
    slot,
    stageScaled: false,
    patternClockMs: Math.random() * 720,
  }
}

function createStageEnemy(state: GameRuntime) {
  const slot = state.mobSpawned

  switch (state.stageIndex) {
    case 0:
      return createScoutEnemy(state, slot)
    case 1:
      return createForgeBuoy(state, slot)
    default:
      return createTerminalSubunit(state, slot)
  }
}

function spawnStageEnemy(state: GameRuntime) {
  state.enemies.push(createStageEnemy(state))
  state.mobSpawned += 1
  state.mobSpawnCooldownMs = getStageEnemySpawnCooldownMs(state)
}

function trySpawnStageEnemy(state: GameRuntime) {
  if (
    state.stagePhase !== 'mob' ||
    state.stageIntroMs > 0 ||
    state.mobSpawned >= state.mobKillsTarget ||
    state.enemies.length >= getStageEnemyCap(state) ||
    state.questionTriggerPending ||
    state.redeployMs > 0
  ) {
    return
  }

  if (state.mobSpawnCooldownMs > 0) {
    return
  }

  spawnStageEnemy(state)
}

function updateScout(enemy: StageEnemy, state: GameRuntime, dt: number, dtMs: number) {
  const anchorX = enemy.targetX + Math.sin((state.clockMs + enemy.patternClockMs) / 520) * 44
  const anchorY = enemy.targetY + Math.cos((state.clockMs + enemy.patternClockMs) / 660) * 18

  enemy.x = lerp(enemy.x, anchorX, Math.min(1, dt * 2.8))
  enemy.y = lerp(enemy.y, anchorY, Math.min(1, dt * 2.6))

  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs)
  if (enemy.entranceMs <= 0 && enemy.fireCooldownMs <= 0) {
    pushAimedBossBullet(
      state,
      enemy.x,
      enemy.y + 18,
      state.player.x,
      state.player.y - 12,
      320,
      1,
      9,
      'saw',
    )
    enemy.fireCooldownMs = getStageEnemyFireCooldownMs(state)
  }
}

function updateForgeBuoy(enemy: StageEnemy, state: GameRuntime, dt: number, dtMs: number) {
  const hoverX = enemy.targetX + Math.sin((state.clockMs + enemy.patternClockMs) / 900) * 34
  const hoverY = enemy.targetY + Math.sin((state.clockMs + enemy.patternClockMs) / 720) * 16
  enemy.x = lerp(enemy.x, hoverX, Math.min(1, dt * 2.1))
  enemy.y = lerp(enemy.y, hoverY, Math.min(1, dt * 2.5))

  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs)
  if (enemy.entranceMs <= 0 && enemy.fireCooldownMs <= 0) {
    pushColumnHazard(
      state,
      enemy.x,
      30,
      enemy.y + 16,
      PLAYER_MAX_Y + 18,
      '#ffc16b',
      460,
      1,
      { style: 'laser', delayMs: 260 },
    )
    enemy.fireCooldownMs = getStageEnemyFireCooldownMs(state)
  }
}

function createTerminalLightningTarget(state: GameRuntime, enemy: StageEnemy): LightningTarget {
  const targetX = clamp(
    state.player.x + (Math.random() * 2 - 1) * 130,
    PLAYER_MIN_X + 120,
    PLAYER_MAX_X - 120,
  )
  const targetY = clamp(
    state.player.y + (Math.random() * 2 - 1) * 88,
    PLAYER_MIN_Y + 92,
    PLAYER_MAX_Y - 70,
  )

  return {
    id: `terminal-lock-${enemy.id}-${state.clockMs}`,
    x: targetX,
    y: targetY,
    width: 176,
    height: 118,
    ttlMs: 920,
    maxTtlMs: 920,
    strikeDelayMs: 420,
    chainIndex: 0,
    struck: false,
    impactMs: 0,
    syncFireOnResolve: false,
  }
}

function updateTerminalSubunit(enemy: StageEnemy, state: GameRuntime, dt: number, dtMs: number) {
  const hoverX = enemy.targetX + Math.sin((state.clockMs + enemy.patternClockMs) / 640) * 30
  const hoverY = enemy.targetY + Math.cos((state.clockMs + enemy.patternClockMs) / 780) * 18
  enemy.x = lerp(enemy.x, hoverX, Math.min(1, dt * 3))
  enemy.y = lerp(enemy.y, hoverY, Math.min(1, dt * 3.2))

  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs)
  if (enemy.entranceMs <= 0 && enemy.fireCooldownMs <= 0) {
    if ((enemy.slot + state.mobKills) % 2 === 0) {
      ;[-0.08, 0.08].forEach((offset) => {
        pushAimedBossBullet(
          state,
          enemy.x,
          enemy.y + 14,
          state.player.x,
          state.player.y - 16,
          280,
          1,
          10,
          'grid',
          offset,
        )
      })
    } else {
      state.lightningTargets.push(createTerminalLightningTarget(state, enemy))
    }
    enemy.fireCooldownMs = getStageEnemyFireCooldownMs(state)
  }
}

export function updateStageEnemies(state: GameRuntime, dtMs: number) {
  if (state.stagePhase !== 'mob') {
    state.enemies = []
    return
  }

  // 3S介绍阶段暂停敌人移动和攻击
  if (state.stageIntroMs > 0) {
    return
  }

  const dt = dtMs / 1000
  state.mobSpawnCooldownMs = Math.max(0, state.mobSpawnCooldownMs - dtMs)
  trySpawnStageEnemy(state)

  state.enemies = state.enemies.filter((enemy) => {
    enemy.entranceMs = Math.max(0, enemy.entranceMs - dtMs)
    enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dtMs)

    switch (enemy.kind) {
      case 'scout':
        updateScout(enemy, state, dt, dtMs)
        break
      case 'forge-buoy':
        updateForgeBuoy(enemy, state, dt, dtMs)
        break
      case 'terminal-subunit':
        updateTerminalSubunit(enemy, state, dt, dtMs)
        break
    }

    return enemy.hp > 0 && enemy.y < GAME_HEIGHT + 120
  })
}

function maybeQueueQuestionFromXp(state: GameRuntime) {
  const nextTarget = getNextQuestionXpTarget(state)
  if (nextTarget === null || state.stageXp < nextTarget) {
    return false
  }

  state.questionsTriggeredFromXp += 1
  state.questionTriggerPending = true
  return true
}

export function tryDamageStageEnemy(
  state: GameRuntime,
  x: number,
  y: number,
  radius: number,
  damage: number,
) {
  const hitEnemy = state.enemies.find((enemy) => {
    const hitRadius = enemy.r + radius
    return distanceSq(enemy.x, enemy.y, x, y) <= hitRadius * hitRadius
  })

  if (!hitEnemy) {
    return null
  }

  return applyDamageToStageEnemy(state, hitEnemy, damage)
}

function applyDamageToStageEnemy(
  state: GameRuntime,
  enemy: StageEnemy,
  damage: number,
) {
  enemy.hp = Math.max(0, enemy.hp - damage)
  enemy.hitFlashMs = 140
  addPulse(state, enemy.x, enemy.y, state.stageIndex === 1 ? '#ffc16b' : state.stageIndex === 2 ? '#9bfec9' : '#61f3ff', enemy.hp <= 0 ? 42 : 22)

  const result = {
    id: enemy.id,
    x: enemy.x,
    y: enemy.y,
    destroyed: enemy.hp <= 0,
    triggeredQuestion: false,
  }

  if (enemy.hp <= 0) {
    state.enemies = state.enemies.filter((candidate) => candidate.id !== enemy.id)
    state.mobKills += 1
    state.stageXp += 1
    state.score += 10 + state.stageIndex * 4
    state.session.score = state.score
    playSound('enemy-explode')
    result.triggeredQuestion = maybeQueueQuestionFromXp(state)
  }

  return result
}

export function damageStageEnemiesInRadius(
  state: GameRuntime,
  x: number,
  y: number,
  radius: number,
  damage: number,
  excludeId?: string,
) {
  const targets = state.enemies.filter((enemy) => {
    if (enemy.id === excludeId) {
      return false
    }

    const hitRadius = enemy.r + radius
    return distanceSq(enemy.x, enemy.y, x, y) <= hitRadius * hitRadius
  })

  return targets.map((enemy) => applyDamageToStageEnemy(state, enemy, damage))
}

export function shouldStartBossPhase(state: GameRuntime) {
  return (
    state.stagePhase === 'mob' &&
    state.mobKills >= state.mobKillsTarget &&
    state.questionGateIndex >= getQuestionGateCount() &&
    !state.questionTriggerPending &&
    !state.questionPaused
  )
}
