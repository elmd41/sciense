import {
  addPulse,
  clamp,
  getActiveStage,
  lerp,
  type BossTelegraphKind,
  type GameRuntime,
} from './runtime'
import { GAME_HEIGHT } from './config'

const FORGE_LANES = [280, 540, 800, 1060, 1320] as const
const TITAN_LANES = [220, 410, 600, 800, 1000, 1190, 1380] as const

type LiveBossPattern = Exclude<BossTelegraphKind, null>

function pushBossBullet(
  state: GameRuntime,
  x: number,
  y: number,
  angle: number,
  speed: number,
  damage = 1,
  radius = 11,
  shape: 'saw' | 'ember' | 'grid' | 'slug' = 'saw',
) {
  state.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: radius,
    damage,
    owner: 'boss',
    ttlMs: 5000,
    shape,
  })
}

function pushStraightBossBullet(
  state: GameRuntime,
  x: number,
  y: number,
  speed: number,
  damage = 2,
  radius = 13,
  shape: 'saw' | 'ember' | 'grid' | 'slug' = 'slug',
) {
  pushBossBullet(state, x, y, Math.PI / 2, speed, damage, radius, shape)
}

function pushColumnHazard(
  state: GameRuntime,
  x: number,
  width: number,
  topY: number,
  bottomY: number,
  color: string,
  ttlMs: number,
  damage = 1,
) {
  state.bossHazards.push({
    kind: 'column',
    x,
    y: topY,
    width,
    height: bottomY - topY,
    ttlMs,
    maxTtlMs: ttlMs,
    damage,
    color,
  })
  addPulse(state, x, topY, color, Math.max(26, width * 0.7))
  addPulse(state, x, bottomY, color, Math.max(34, width * 0.85))
}

function pushBeamHazard(
  state: GameRuntime,
  x: number,
  y: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  ttlMs: number,
  damage = 1,
) {
  state.bossHazards.push({
    kind: 'beam',
    x,
    y,
    x2,
    y2,
    width,
    ttlMs,
    maxTtlMs: ttlMs,
    damage,
    color,
  })
  addPulse(state, x, y, color, Math.max(24, width))
  addPulse(state, x2, y2, color, Math.max(20, width * 0.88))
}

function getClosestLaneIndex(x: number, lanes: readonly number[]) {
  let closestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY

  lanes.forEach((lane, index) => {
    const distance = Math.abs(lane - x)
    if (distance < bestDistance) {
      closestIndex = index
      bestDistance = distance
    }
  })

  return closestIndex
}

function getSentinelPatternCycle(state: GameRuntime): readonly LiveBossPattern[] {
  return isBossEnraged(state)
    ? ['sentinel-scissors', 'sentinel-lock', 'sentinel-drop', 'sentinel-lock']
    : ['sentinel-lock', 'sentinel-scissors', 'sentinel-drop']
}

function getForgePatternCycle(state: GameRuntime): readonly LiveBossPattern[] {
  return isBossEnraged(state)
    ? ['forge-columns', 'forge-fan', 'forge-barrage', 'forge-columns']
    : ['forge-fan', 'forge-columns', 'forge-barrage']
}

function getTitanPatternCycle(state: GameRuntime): readonly LiveBossPattern[] {
  return isBossEnraged(state)
    ? ['titan-grid', 'titan-pincer', 'titan-array', 'titan-pincer']
    : ['titan-grid', 'titan-pincer', 'titan-array']
}

function getNextBossPattern(state: GameRuntime): LiveBossPattern {
  const cycle =
    state.stageIndex === 0
      ? getSentinelPatternCycle(state)
      : state.stageIndex === 1
        ? getForgePatternCycle(state)
        : getTitanPatternCycle(state)

  return cycle[state.boss.attackCycle % cycle.length]
}

function getForgeOpenLaneIndexes(state: GameRuntime) {
  const anchorIndex = getClosestLaneIndex(state.player.x, FORGE_LANES)
  if (isBossEnraged(state)) {
    return [anchorIndex]
  }

  const supportIndex =
    anchorIndex <= 1
      ? Math.min(anchorIndex + 1, FORGE_LANES.length - 1)
      : Math.max(anchorIndex - 1, 0)

  return Array.from(new Set([anchorIndex, supportIndex])).sort((left, right) => left - right)
}

export function getForgeBlockedLaneXs(state: GameRuntime) {
  const openIndexes = getForgeOpenLaneIndexes(state)
  return FORGE_LANES.filter((_, index) => !openIndexes.includes(index))
}

function getTitanBlockedLaneIndexes(state: GameRuntime) {
  const patterns = isBossEnraged(state)
    ? [
        [0, 2, 3, 5, 6],
        [0, 1, 3, 5, 6],
        [0, 1, 2, 4, 6],
        [1, 2, 4, 5, 6],
      ]
    : [
        [0, 2, 4, 6],
        [1, 3, 5],
        [0, 1, 5, 6],
        [1, 2, 4, 5],
      ]

  return patterns[state.boss.attackCycle % patterns.length]
}

export function getTitanBlockedLaneXs(state: GameRuntime) {
  const blockedIndexes = getTitanBlockedLaneIndexes(state)
  return TITAN_LANES.filter((_, index) => blockedIndexes.includes(index))
}

export function isBossEnraged(state: GameRuntime) {
  return state.boss.enraged
}

export function getBossEnrageThreshold(state: GameRuntime) {
  if (state.stageIndex === 0) {
    return 0.45
  }
  if (state.stageIndex === 1) {
    return 0.52
  }
  return 0.62
}

function spawnSentinelLockPattern(state: GameRuntime) {
  const targetX = state.boss.telegraphTargetX ?? state.player.x
  const targetY = state.boss.telegraphTargetY ?? state.player.y - 18
  const aimedAngle = Math.atan2(targetY - state.boss.y, targetX - state.boss.x)
  const offsets = isBossEnraged(state)
    ? [-0.32, -0.16, 0, 0.16, 0.32]
    : [-0.22, 0, 0.22]

  offsets.forEach((offset) => {
    pushBossBullet(
      state,
      state.boss.x,
      state.boss.y + 18,
      aimedAngle + offset,
      320 + Math.abs(offset) * 150,
      offset === 0 ? 2 : 1,
      offset === 0 ? 11 : 9,
      offset === 0 ? 'slug' : 'saw',
    )

    if (offset === 0) {
      pushBeamHazard(
        state,
        state.boss.x,
        state.boss.y + 24,
        targetX,
        targetY,
        22,
        '#61f3ff',
        120,
        1,
      )
    }
  })

  if (isBossEnraged(state)) {
    pushBossBullet(state, state.boss.x - 82, state.boss.y + 6, aimedAngle - 0.08, 360, 1, 9, 'saw')
    pushBossBullet(state, state.boss.x + 82, state.boss.y + 6, aimedAngle + 0.08, 360, 1, 9, 'saw')
  }
}

function spawnSentinelScissorsPattern(state: GameRuntime) {
  const leftOriginX = state.boss.x - 92
  const rightOriginX = state.boss.x + 92
  const slashOffsets = [-0.46, -0.26, -0.08]
  const lowerY = GAME_HEIGHT - 142
  const leftImpactX = clamp(state.boss.x - 196, 170, 1430)
  const rightImpactX = clamp(state.boss.x + 196, 170, 1430)

  slashOffsets.forEach((offset, index) => {
    pushBossBullet(state, leftOriginX, state.boss.y + 8, Math.PI / 2 + offset, 260 + index * 28, 1, 10, 'saw')
    pushBossBullet(state, rightOriginX, state.boss.y + 8, Math.PI / 2 - offset, 260 + index * 28, 1, 10, 'saw')
  })

  pushBeamHazard(state, leftOriginX, state.boss.y + 12, rightImpactX, lowerY, 18, '#61f3ff', 180, 1)
  pushBeamHazard(state, rightOriginX, state.boss.y + 12, leftImpactX, lowerY, 18, '#61f3ff', 180, 1)

  if (isBossEnraged(state)) {
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 28, 340, 2, 13, 'slug')
    pushBeamHazard(
      state,
      state.boss.x - 34,
      state.boss.y + 20,
      clamp(state.boss.x + 110, 180, 1420),
      GAME_HEIGHT - 224,
      12,
      '#89f4ff',
      140,
      1,
    )
    pushBeamHazard(
      state,
      state.boss.x + 34,
      state.boss.y + 20,
      clamp(state.boss.x - 110, 180, 1420),
      GAME_HEIGHT - 224,
      12,
      '#89f4ff',
      140,
      1,
    )
  }
}

function spawnSentinelDropPattern(state: GameRuntime) {
  const podXs = [state.boss.x - 112, state.boss.x + 112]

  podXs.forEach((x) => {
    pushStraightBossBullet(state, x, state.boss.y + 26, 370, 2, 13, 'slug')
    pushBossBullet(
      state,
      x,
      state.boss.y + 14,
      Math.PI / 2 + (x < state.boss.x ? 0.18 : -0.18),
      290,
      1,
      9,
      'saw',
    )
    pushColumnHazard(state, x, 38, state.boss.y + 24, GAME_HEIGHT - 86, '#61f3ff', 220, 1)
  })

  if (isBossEnraged(state)) {
    ;[-56, 0, 56].forEach((offset) => {
      pushStraightBossBullet(state, state.boss.x + offset, state.boss.y + 30, 320, 2, 12, 'slug')
    })
  }
}

function spawnForgeFanPattern(state: GameRuntime) {
  const offsets = isBossEnraged(state)
    ? [-0.82, -0.56, -0.36, -0.14, 0.14, 0.36, 0.56, 0.82]
    : [-0.68, -0.42, -0.18, 0.18, 0.42, 0.68]
  const impactY = GAME_HEIGHT - 154

  offsets.forEach((offset, index) => {
    pushBossBullet(state, state.boss.x, state.boss.y + 22, Math.PI / 2 + offset, 220 + index * 16, 1, 11, 'ember')
  })

  pushBossBullet(state, state.boss.x - 74, state.boss.y + 12, Math.PI / 2 - 0.12, 210, 2, 13, 'slug')
  pushBossBullet(state, state.boss.x + 74, state.boss.y + 12, Math.PI / 2 + 0.12, 210, 2, 13, 'slug')
  pushBeamHazard(state, state.boss.x - 78, state.boss.y + 14, state.boss.x - 180, impactY, 18, '#ffc16b', 200, 1)
  pushBeamHazard(state, state.boss.x, state.boss.y + 18, state.boss.x, impactY + 14, 18, '#ffc16b', 180, 1)
  pushBeamHazard(state, state.boss.x + 78, state.boss.y + 14, state.boss.x + 180, impactY, 18, '#ffc16b', 200, 1)

  if (isBossEnraged(state)) {
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 28, 320, 2, 14, 'slug')
  }
}

function spawnForgeColumnsPattern(state: GameRuntime) {
  const blockedLanes = getForgeBlockedLaneXs(state)

  blockedLanes.forEach((laneX) => {
    pushStraightBossBullet(state, laneX, state.boss.y + 36, 255, 2, 15, 'slug')
    pushColumnHazard(state, laneX, 56, state.boss.y + 28, GAME_HEIGHT - 88, '#ffc16b', 260, 1)

    if (isBossEnraged(state)) {
      pushBossBullet(
        state,
        laneX,
        state.boss.y + 18,
        Math.PI / 2 + (laneX < state.player.x ? 0.16 : -0.16),
        230,
        1,
        9,
        'ember',
      )
    }
  })
}

function spawnForgeBarragePattern(state: GameRuntime) {
  const leftOffsets = [-0.52, -0.34, -0.16, 0.02]
  const rightOffsets = [0.52, 0.34, 0.16, -0.02]

  leftOffsets.forEach((offset, index) => {
    pushBossBullet(state, state.boss.x - 108, state.boss.y + 6, Math.PI / 2 + offset, 230 + index * 24, 1, 11, 'ember')
  })

  rightOffsets.forEach((offset, index) => {
    pushBossBullet(state, state.boss.x + 108, state.boss.y + 6, Math.PI / 2 + offset, 230 + index * 24, 1, 11, 'ember')
  })

  if (isBossEnraged(state)) {
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 30, 300, 2, 14, 'slug')
  }
}

function spawnTitanGridPattern(state: GameRuntime) {
  const blockedLanes = getTitanBlockedLaneXs(state)

  blockedLanes.forEach((laneX) => {
    pushStraightBossBullet(state, laneX, state.boss.y + 34, 310, 2, 14, 'grid')
    pushColumnHazard(state, laneX, 42, state.boss.y - 12, GAME_HEIGHT - 82, '#9bfec9', 280, 1)
  })

  if (isBossEnraged(state)) {
    const aimedAngle = Math.atan2(state.player.y - state.boss.y, state.player.x - state.boss.x)
    pushBossBullet(state, state.boss.x - 82, state.boss.y + 4, aimedAngle - 0.12, 340, 2, 12, 'grid')
    pushBossBullet(state, state.boss.x + 82, state.boss.y + 4, aimedAngle + 0.12, 340, 2, 12, 'grid')
  }
}

function spawnTitanPincerPattern(state: GameRuntime) {
  const targetX = clamp(state.boss.telegraphTargetX ?? state.player.x, 280, 1320)
  const targetY = clamp(state.boss.telegraphTargetY ?? (state.player.y - 18), 320, GAME_HEIGHT - 220)
  const pinchLeftX = clamp(targetX - 96, 170, 1430)
  const pinchRightX = clamp(targetX + 96, 170, 1430)
  const pinchY = GAME_HEIGHT - 144
  const leftOriginX = state.boss.x - 118
  const rightOriginX = state.boss.x + 118
  const leftSlugTargetX = targetX - 60
  const rightSlugTargetX = targetX + 60
  const leftAngle = Math.atan2(pinchY - (state.boss.y + 8), pinchLeftX - leftOriginX)
  const rightAngle = Math.atan2(pinchY - (state.boss.y + 8), pinchRightX - rightOriginX)
  const angleSpread = [-0.16, 0, 0.16]

  angleSpread.forEach((offset, index) => {
    pushBossBullet(state, leftOriginX, state.boss.y + 8, leftAngle + offset, 280 + index * 24, 1, 10, 'grid')
  })

  angleSpread.forEach((offset, index) => {
    pushBossBullet(state, rightOriginX, state.boss.y + 8, rightAngle - offset, 280 + index * 24, 1, 10, 'grid')
  })

  pushBeamHazard(state, leftOriginX, state.boss.y + 10, pinchLeftX, pinchY, 16, '#9bfec9', 190, 1)
  pushBeamHazard(state, rightOriginX, state.boss.y + 10, pinchRightX, pinchY, 16, '#9bfec9', 190, 1)
  pushColumnHazard(state, pinchLeftX, 30, state.boss.y + 18, GAME_HEIGHT - 104, '#9bfec9', 210, 1)
  pushColumnHazard(state, pinchRightX, 30, state.boss.y + 18, GAME_HEIGHT - 104, '#9bfec9', 210, 1)
  pushBossBullet(
    state,
    state.boss.x - 30,
    state.boss.y + 24,
    Math.atan2(targetY - (state.boss.y + 24), leftSlugTargetX - (state.boss.x - 30)),
    320,
    2,
    12,
    'grid',
  )
  pushBossBullet(
    state,
    state.boss.x + 30,
    state.boss.y + 24,
    Math.atan2(targetY - (state.boss.y + 24), rightSlugTargetX - (state.boss.x + 30)),
    320,
    2,
    12,
    'grid',
  )

  if (isBossEnraged(state)) {
    const aimedAngle = Math.atan2(targetY - state.boss.y, targetX - state.boss.x)
    pushBossBullet(state, state.boss.x, state.boss.y + 10, aimedAngle, 360, 2, 12, 'slug')
  }
}

function spawnTitanArrayPattern(state: GameRuntime) {
  const emitters = [state.boss.x - 150, state.boss.x, state.boss.x + 150]

  emitters.forEach((emitterX, index) => {
    pushStraightBossBullet(state, emitterX, state.boss.y + 24, index === 1 ? 340 : 300, 2, 13, 'grid')
    pushColumnHazard(
      state,
      emitterX,
      index === 1 ? 46 : 32,
      state.boss.y - 4,
      GAME_HEIGHT - 90,
      '#9bfec9',
      300,
      index === 1 ? 1 : 1,
    )

    if (index !== 1) {
      pushBossBullet(
        state,
        emitterX,
        state.boss.y + 8,
        Math.PI / 2 + (emitterX < state.boss.x ? -0.18 : 0.18),
        270,
        1,
        10,
        'grid',
      )
    }
  })

  if (isBossEnraged(state)) {
    ;[-280, 280].forEach((offset) => {
      pushStraightBossBullet(state, state.boss.x + offset, state.boss.y + 30, 310, 2, 12, 'grid')
    })
  }
}

export function getBossTelegraphDuration(state: GameRuntime) {
  switch (state.boss.telegraphKind) {
    case 'sentinel-lock':
      return (isBossEnraged(state) ? 560 : 720) + (state.questionGateIndex === 0 ? 140 : 0)
    case 'sentinel-scissors':
      return (isBossEnraged(state) ? 520 : 640) + (state.questionGateIndex === 0 ? 120 : 0)
    case 'sentinel-drop':
      return (isBossEnraged(state) ? 480 : 580) + (state.questionGateIndex === 0 ? 120 : 0)
    case 'forge-fan':
      return isBossEnraged(state) ? 560 : 720
    case 'forge-columns':
      return isBossEnraged(state) ? 700 : 860
    case 'forge-barrage':
      return isBossEnraged(state) ? 600 : 760
    case 'titan-grid':
      return isBossEnraged(state) ? 740 : 920
    case 'titan-pincer':
      return isBossEnraged(state) ? 620 : 760
    case 'titan-array':
      return isBossEnraged(state) ? 680 : 820
    default:
      return 600
  }
}

export function beginBossAttack(state: GameRuntime) {
  state.boss.telegraphKind = getNextBossPattern(state)
  const snapshotTarget =
    state.boss.telegraphKind === 'sentinel-lock' || state.boss.telegraphKind === 'titan-pincer'
      ? { x: state.player.x, y: state.player.y - 16 }
      : null
  state.boss.telegraphTargetX = snapshotTarget?.x ?? null
  state.boss.telegraphTargetY = snapshotTarget?.y ?? null
  const duration = getBossTelegraphDuration(state)
  state.boss.telegraphMs = duration
  state.boss.telegraphTotalMs = duration
  addPulse(state, state.boss.x, state.boss.y + 18, getActiveStage(state).accent, 56)
}

export function updateBossMovement(state: GameRuntime, dt: number) {
  if (state.stageIndex === 0) {
    const speed = isBossEnraged(state) ? 148 : 96
    const focusTargetX =
      state.boss.telegraphKind === 'sentinel-lock'
        ? clamp(state.boss.telegraphTargetX ?? state.player.x, 260, 1340)
        : state.boss.telegraphKind === 'sentinel-drop'
          ? 800
          : null

    if (focusTargetX === null) {
      state.boss.x += state.boss.dir * speed * dt
      if (state.boss.x < 220 || state.boss.x > 1380) {
        state.boss.dir *= -1
        state.boss.x = clamp(state.boss.x, 220, 1380)
      }
    } else {
      state.boss.x = lerp(state.boss.x, focusTargetX, 0.1)
    }

    state.boss.y = lerp(
      state.boss.y,
      176 + Math.sin(state.clockMs / (isBossEnraged(state) ? 420 : 680)) * (isBossEnraged(state) ? 26 : 12),
      0.1,
    )
    return
  }

  if (state.stageIndex === 1) {
    const isColumnAttack = state.boss.telegraphKind === 'forge-columns'
    if (isColumnAttack) {
      state.boss.x = lerp(state.boss.x, 800, 0.08)
      state.boss.y = lerp(state.boss.y, 150, 0.12)
      return
    }

    state.boss.x += state.boss.dir * (isBossEnraged(state) ? 176 : 138) * dt
    if (state.boss.x < 220 || state.boss.x > 1380) {
      state.boss.dir *= -1
      state.boss.x = clamp(state.boss.x, 220, 1380)
    }
    state.boss.y = 176 + Math.sin(state.clockMs / (isBossEnraged(state) ? 300 : 440)) * (isBossEnraged(state) ? 48 : 34)
    return
  }

  if (state.boss.telegraphKind === 'titan-grid') {
    state.boss.x = lerp(state.boss.x, 800, 0.08)
    state.boss.y = lerp(state.boss.y, 150, 0.1)
    return
  }

  if (state.boss.telegraphKind === 'titan-pincer') {
    const targetX = clamp(state.boss.telegraphTargetX ?? state.player.x, 340, 1260)
    state.boss.x = lerp(state.boss.x, targetX, 0.06)
    state.boss.y = lerp(state.boss.y, 182, 0.08)
    return
  }

  const targetX = 800 + Math.sin(state.clockMs / (isBossEnraged(state) ? 520 : 780)) * (isBossEnraged(state) ? 320 : 260)
  const targetY = 172 + Math.cos(state.clockMs / (isBossEnraged(state) ? 300 : 420)) * (isBossEnraged(state) ? 58 : 42)
  state.boss.x = lerp(state.boss.x, targetX, isBossEnraged(state) ? 0.08 : 0.055)
  state.boss.y = lerp(state.boss.y, targetY, isBossEnraged(state) ? 0.11 : 0.08)
}

export function getBossFireCooldown(state: GameRuntime) {
  if (state.stageIndex === 0) {
    const baseCooldown = isBossEnraged(state) ? 700 : 940
    return baseCooldown + (state.questionGateIndex === 0 ? 260 : 0)
  }

  if (state.stageIndex === 1) {
    return isBossEnraged(state) ? 640 : 840
  }

  return isBossEnraged(state) ? 560 : 760
}

export function getBossThreatLabel(state: GameRuntime) {
  switch (state.boss.telegraphKind) {
    case 'sentinel-lock':
      return '猎隼锁定贯穿'
    case 'sentinel-scissors':
      return '猎隼交叉切轨'
    case 'sentinel-drop':
      return '猎隼下压封线'
    case 'forge-fan':
      return '重锤熔流扇压'
    case 'forge-columns':
      return '重锤柱列坠压'
    case 'forge-barrage':
      return '重锤双臂灼射'
    case 'titan-grid':
      return '中枢矩阵封锁'
    case 'titan-pincer':
      return '中枢夹击闭合'
    case 'titan-array':
      return '中枢主阵列齐射'
    default:
      return state.stageIndex === 0 ? '猎隼机动' : state.stageIndex === 1 ? '重锤校准' : '中枢布控'
  }
}

export function spawnBossPattern(state: GameRuntime) {
  const stage = getActiveStage(state)
  const pattern = state.boss.telegraphKind ?? getNextBossPattern(state)
  addPulse(state, state.boss.x, state.boss.y, stage.accent, 78)

  switch (pattern) {
    case 'sentinel-lock':
      spawnSentinelLockPattern(state)
      break
    case 'sentinel-scissors':
      spawnSentinelScissorsPattern(state)
      break
    case 'sentinel-drop':
      spawnSentinelDropPattern(state)
      break
    case 'forge-fan':
      spawnForgeFanPattern(state)
      break
    case 'forge-columns':
      spawnForgeColumnsPattern(state)
      break
    case 'forge-barrage':
      spawnForgeBarragePattern(state)
      break
    case 'titan-grid':
      spawnTitanGridPattern(state)
      break
    case 'titan-pincer':
      spawnTitanPincerPattern(state)
      break
    case 'titan-array':
      spawnTitanArrayPattern(state)
      break
  }

  state.boss.attackCycle += 1
  state.boss.telegraphTargetX = null
  state.boss.telegraphTargetY = null
}
