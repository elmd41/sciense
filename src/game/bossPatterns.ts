import {
  addPulse,
  clamp,
  getActiveStage,
  lerp,
  type BossPattern,
  type GameRuntime,
} from './runtime'
import { GAME_HEIGHT } from './config'
import { getBossPhaseLabel, isBossDesperate } from './bossPhase'

const FORGE_LANES = [280, 540, 800, 1060, 1320] as const
const TITAN_LANES = [220, 410, 600, 800, 1000, 1190, 1380] as const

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

function shufflePatternBag(patterns: readonly BossPattern[]) {
  const bag = patterns.slice()
  for (let index = bag.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = bag[index]
    bag[index] = bag[swapIndex]
    bag[swapIndex] = current
  }
  return bag
}

function getBossPatternPool(state: GameRuntime): readonly BossPattern[] {
  if (state.stageIndex === 0) {
    return isBossDesperate(state)
      ? ['sentinel-lock', 'sentinel-drop', 'sentinel-scissors', 'sentinel-lock', 'sentinel-drop']
      : ['sentinel-lock', 'sentinel-scissors', 'sentinel-drop']
  }

  if (state.stageIndex === 1) {
    return isBossDesperate(state)
      ? ['forge-columns', 'forge-barrage', 'forge-fan', 'forge-columns', 'forge-barrage']
      : ['forge-fan', 'forge-columns', 'forge-barrage']
  }

  return isBossDesperate(state)
    ? ['titan-grid', 'titan-array', 'titan-pincer', 'titan-grid', 'titan-pincer']
    : ['titan-grid', 'titan-pincer', 'titan-array']
}

function refillPatternBag(state: GameRuntime) {
  const bag = shufflePatternBag(getBossPatternPool(state))
  if (bag.length > 1 && state.boss.lastPattern && bag[0] === state.boss.lastPattern) {
    const nextIndex = bag.findIndex((pattern) => pattern !== state.boss.lastPattern)
    if (nextIndex > 0) {
      const current = bag[0]
      bag[0] = bag[nextIndex]
      bag[nextIndex] = current
    }
  }

  state.boss.patternBag = bag
}

function takeNextBossPattern(state: GameRuntime): BossPattern {
  if (state.boss.patternBag.length === 0) {
    refillPatternBag(state)
  }

  const pattern =
    state.boss.patternBag.shift()
    ?? (state.stageIndex === 0 ? 'sentinel-lock' : state.stageIndex === 1 ? 'forge-fan' : 'titan-grid')
  state.boss.lastPattern = pattern
  return pattern
}

function getForgeOpenLaneIndexes(state: GameRuntime) {
  const anchorIndex = getClosestLaneIndex(state.player.x, FORGE_LANES)
  if (isBossDesperate(state)) {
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
  const patterns = isBossDesperate(state)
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

function spawnSentinelLockPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
  const targetX = state.boss.telegraphTargetX ?? state.player.x
  const targetY = state.boss.telegraphTargetY ?? state.player.y - 18
  const aimedAngle = Math.atan2(targetY - state.boss.y, targetX - state.boss.x)
  const offsets = desperate ? [-0.32, -0.16, 0, 0.16, 0.32] : [-0.22, 0, 0.22]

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
        desperate ? 26 : 22,
        '#61f3ff',
        desperate ? 160 : 120,
        1,
      )
    }
  })

  if (desperate) {
    pushBossBullet(state, state.boss.x - 82, state.boss.y + 6, aimedAngle - 0.08, 360, 1, 9, 'saw')
    pushBossBullet(state, state.boss.x + 82, state.boss.y + 6, aimedAngle + 0.08, 360, 1, 9, 'saw')
    pushBossBullet(state, state.boss.x, state.boss.y + 2, aimedAngle, 390, 2, 12, 'slug')
  }
}

function spawnSentinelScissorsPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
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

  if (desperate) {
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
  const desperate = isBossDesperate(state)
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
    pushColumnHazard(state, x, desperate ? 52 : 38, state.boss.y + 24, GAME_HEIGHT - 86, '#61f3ff', 220, 1)
  })

  if (desperate) {
    ;[-56, 0, 56].forEach((offset) => {
      pushStraightBossBullet(state, state.boss.x + offset, state.boss.y + 30, 320, 2, 12, 'slug')
    })
    pushBossBullet(state, state.boss.x - 146, state.boss.y + 10, Math.PI / 2 + 0.34, 310, 1, 10, 'saw')
    pushBossBullet(state, state.boss.x + 146, state.boss.y + 10, Math.PI / 2 - 0.34, 310, 1, 10, 'saw')
  }
}

function spawnForgeFanPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
  const offsets = desperate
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

  if (desperate) {
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 28, 320, 2, 14, 'slug')
    pushBossBullet(state, state.boss.x - 48, state.boss.y + 18, Math.PI / 2 - 0.08, 280, 1, 10, 'ember')
    pushBossBullet(state, state.boss.x + 48, state.boss.y + 18, Math.PI / 2 + 0.08, 280, 1, 10, 'ember')
  }
}

function spawnForgeColumnsPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
  const blockedLanes = getForgeBlockedLaneXs(state)

  blockedLanes.forEach((laneX) => {
    pushStraightBossBullet(state, laneX, state.boss.y + 36, 255, 2, 15, 'slug')
    pushColumnHazard(state, laneX, desperate ? 60 : 56, state.boss.y + 28, GAME_HEIGHT - 88, '#ffc16b', 260, 1)

    if (desperate) {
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
  const desperate = isBossDesperate(state)
  const leftOffsets = [-0.52, -0.34, -0.16, 0.02]
  const rightOffsets = [0.52, 0.34, 0.16, -0.02]

  leftOffsets.forEach((offset, index) => {
    pushBossBullet(state, state.boss.x - 108, state.boss.y + 6, Math.PI / 2 + offset, 230 + index * 24, 1, 11, 'ember')
  })

  rightOffsets.forEach((offset, index) => {
    pushBossBullet(state, state.boss.x + 108, state.boss.y + 6, Math.PI / 2 + offset, 230 + index * 24, 1, 11, 'ember')
  })

  if (desperate) {
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 30, 300, 2, 14, 'slug')
    pushBeamHazard(state, state.boss.x, state.boss.y + 26, state.boss.x, GAME_HEIGHT - 130, 14, '#ffd27d', 170, 1)
  }
}

function spawnTitanGridPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
  const blockedLanes = getTitanBlockedLaneXs(state)

  blockedLanes.forEach((laneX) => {
    pushStraightBossBullet(state, laneX, state.boss.y + 34, 310, 2, 14, 'grid')
    pushColumnHazard(state, laneX, 42, state.boss.y - 12, GAME_HEIGHT - 82, '#9bfec9', 280, 1)
  })

  if (desperate) {
    const aimedAngle = Math.atan2(state.player.y - state.boss.y, state.player.x - state.boss.x)
    pushBossBullet(state, state.boss.x - 82, state.boss.y + 4, aimedAngle - 0.12, 340, 2, 12, 'grid')
    pushBossBullet(state, state.boss.x + 82, state.boss.y + 4, aimedAngle + 0.12, 340, 2, 12, 'grid')
    pushStraightBossBullet(state, state.boss.x, state.boss.y + 24, 330, 2, 13, 'slug')
  }
}

function spawnTitanPincerPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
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
  const columnWidth = desperate ? 38 : 30

  angleSpread.forEach((offset, index) => {
    pushBossBullet(state, leftOriginX, state.boss.y + 8, leftAngle + offset, 280 + index * 24, 1, 10, 'grid')
  })

  angleSpread.forEach((offset, index) => {
    pushBossBullet(state, rightOriginX, state.boss.y + 8, rightAngle - offset, 280 + index * 24, 1, 10, 'grid')
  })

  pushBeamHazard(state, leftOriginX, state.boss.y + 10, pinchLeftX, pinchY, 16, '#9bfec9', 190, 1)
  pushBeamHazard(state, rightOriginX, state.boss.y + 10, pinchRightX, pinchY, 16, '#9bfec9', 190, 1)
  pushColumnHazard(state, pinchLeftX, columnWidth, state.boss.y + 18, GAME_HEIGHT - 104, '#9bfec9', 210, 1)
  pushColumnHazard(state, pinchRightX, columnWidth, state.boss.y + 18, GAME_HEIGHT - 104, '#9bfec9', 210, 1)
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

  if (desperate) {
    const aimedAngle = Math.atan2(targetY - state.boss.y, targetX - state.boss.x)
    pushBossBullet(state, state.boss.x, state.boss.y + 10, aimedAngle, 360, 2, 12, 'slug')
  }
}

function spawnTitanArrayPattern(state: GameRuntime) {
  const desperate = isBossDesperate(state)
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
      1,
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

  if (desperate) {
    ;[-280, 280].forEach((offset) => {
      pushStraightBossBullet(state, state.boss.x + offset, state.boss.y + 30, 310, 2, 12, 'grid')
    })
    pushBossBullet(state, state.boss.x - 150, state.boss.y + 16, Math.PI / 2 - 0.08, 300, 1, 10, 'grid')
    pushBossBullet(state, state.boss.x + 150, state.boss.y + 16, Math.PI / 2 + 0.08, 300, 1, 10, 'grid')
  }
}

function getQuestionWindowTelegraphBonus(state: GameRuntime, baseMs: number) {
  return state.stageIndex === 0 && state.questionGateIndex === 0 ? baseMs : 0
}

export function getBossTelegraphDuration(state: GameRuntime) {
  const desperateMultiplier = isBossDesperate(state) ? 0.85 : 1
  const baseDuration = (() => {
    switch (state.boss.telegraphKind) {
      case 'sentinel-lock':
        return 720 + getQuestionWindowTelegraphBonus(state, 140)
      case 'sentinel-scissors':
        return 640 + getQuestionWindowTelegraphBonus(state, 120)
      case 'sentinel-drop':
        return 580 + getQuestionWindowTelegraphBonus(state, 120)
      case 'forge-fan':
        return 720
      case 'forge-columns':
        return 860
      case 'forge-barrage':
        return 760
      case 'titan-grid':
        return 920
      case 'titan-pincer':
        return 760
      case 'titan-array':
        return 820
      default:
        return 600
    }
  })()

  return Math.round(baseDuration * desperateMultiplier)
}

export function beginBossAttack(state: GameRuntime) {
  state.boss.telegraphKind = takeNextBossPattern(state)
  const snapshotTarget =
    state.boss.telegraphKind === 'sentinel-lock' || state.boss.telegraphKind === 'titan-pincer'
      ? { x: state.player.x, y: state.player.y - 16 }
      : null
  state.boss.telegraphTargetX = snapshotTarget?.x ?? null
  state.boss.telegraphTargetY = snapshotTarget?.y ?? null
  const duration = getBossTelegraphDuration(state)
  state.boss.telegraphMs = duration
  state.boss.telegraphTotalMs = duration
  addPulse(state, state.boss.x, state.boss.y + 18, getActiveStage(state).accent, isBossDesperate(state) ? 68 : 56)
}

export function updateBossMovement(state: GameRuntime, dt: number) {
  const speedMultiplier = isBossDesperate(state) ? 1.2 : 1
  const bobMultiplier = isBossDesperate(state) ? 1.2 : 1

  if (state.stageIndex === 0) {
    const speed = 96 * speedMultiplier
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
      176 + Math.sin(state.clockMs / (isBossDesperate(state) ? 420 : 680)) * 12 * bobMultiplier,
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

    state.boss.x += state.boss.dir * 138 * speedMultiplier * dt
    if (state.boss.x < 220 || state.boss.x > 1380) {
      state.boss.dir *= -1
      state.boss.x = clamp(state.boss.x, 220, 1380)
    }
    state.boss.y = 176 + Math.sin(state.clockMs / (isBossDesperate(state) ? 300 : 440)) * 34 * bobMultiplier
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

  const targetX = 800 + Math.sin(state.clockMs / (isBossDesperate(state) ? 520 : 780)) * 260 * bobMultiplier
  const targetY = 172 + Math.cos(state.clockMs / (isBossDesperate(state) ? 300 : 420)) * 42 * bobMultiplier
  state.boss.x = lerp(state.boss.x, targetX, isBossDesperate(state) ? 0.08 : 0.055)
  state.boss.y = lerp(state.boss.y, targetY, isBossDesperate(state) ? 0.11 : 0.08)
}

export function getBossFireCooldown(state: GameRuntime) {
  if (state.stageIndex === 0) {
    const baseCooldown = 940 * (isBossDesperate(state) ? 0.8 : 1)
    return Math.round(baseCooldown + (state.questionGateIndex === 0 ? 260 : 0))
  }

  if (state.stageIndex === 1) {
    return Math.round(840 * (isBossDesperate(state) ? 0.8 : 1))
  }

  return Math.round(760 * (isBossDesperate(state) ? 0.8 : 1))
}

export function getBossThreatLabel(state: GameRuntime) {
  const baseLabel = (() => {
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
  })()

  return isBossDesperate(state) ? `${baseLabel} · ${getBossPhaseLabel(state)}` : baseLabel
}

export function spawnBossPattern(state: GameRuntime) {
  const stage = getActiveStage(state)
  const pattern = state.boss.telegraphKind ?? takeNextBossPattern(state)
  addPulse(state, state.boss.x, state.boss.y, stage.accent, isBossDesperate(state) ? 94 : 78)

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
