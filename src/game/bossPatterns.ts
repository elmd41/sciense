import { GAME_HEIGHT } from './config'
import { pushBeamHazard, pushBossBullet, pushColumnHazard, pushStraightBossBullet } from './bossAttackPrimitives'
import { addPulse, clamp, getActiveStage, lerp, type BossPattern, type GameRuntime } from './runtime'
import { getBossPhaseLabel, isBossDesperate } from './bossPhase'
import {
  buildForgeTelegraphMarkers,
  getForgePatternPool,
  getForgeTelegraphDuration,
  getForgeThreatLabel,
  spawnForgePattern,
  updateForgeBossMovement,
} from './bossStage2'
import {
  buildTitanTelegraphMarkers,
  getTitanPatternPool,
  getTitanTelegraphDuration,
  getTitanThreatLabel,
  spawnTitanPattern,
  updateTitanBossMovement,
} from './bossStage3'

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
    return getForgePatternPool(isBossDesperate(state))
  }

  return getTitanPatternPool(isBossDesperate(state))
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
    ?? (state.stageIndex === 0
      ? 'sentinel-lock'
      : state.stageIndex === 1
        ? 'forge-vertical-lock'
        : 'titan-summon')
  state.boss.lastPattern = pattern
  return pattern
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

export function getBossTelegraphDuration(state: GameRuntime) {
  const desperateMultiplier = isBossDesperate(state) ? 0.85 : 1
  const baseDuration = (() => {
    switch (state.boss.telegraphKind) {
      case 'sentinel-lock':
        return 720 + (state.stageIndex === 0 && state.questionGateIndex === 0 ? 140 : 0)
      case 'sentinel-scissors':
        return 640 + (state.stageIndex === 0 && state.questionGateIndex === 0 ? 120 : 0)
      case 'sentinel-drop':
        return 580 + (state.stageIndex === 0 && state.questionGateIndex === 0 ? 120 : 0)
      case 'forge-vertical-lock':
      case 'forge-horizontal-lock':
      case 'forge-sweep':
        return getForgeTelegraphDuration(state.boss.telegraphKind)
      case 'titan-summon':
      case 'titan-lightning-lock':
      case 'titan-chain-storm':
        return getTitanTelegraphDuration(state.boss.telegraphKind)
      default:
        return 600
    }
  })()

  return Math.round(baseDuration * desperateMultiplier)
}

function buildTelegraphMarkers(state: GameRuntime, pattern: BossPattern) {
  if (pattern === 'forge-vertical-lock' || pattern === 'forge-horizontal-lock' || pattern === 'forge-sweep') {
    return buildForgeTelegraphMarkers(state, pattern)
  }
  if (pattern === 'titan-summon' || pattern === 'titan-lightning-lock' || pattern === 'titan-chain-storm') {
    return buildTitanTelegraphMarkers(state, pattern)
  }
  return []
}

export function beginBossAttack(state: GameRuntime) {
  state.boss.telegraphKind = takeNextBossPattern(state)
  const snapshotTarget =
    state.boss.telegraphKind === 'sentinel-lock'
      ? { x: state.player.x, y: state.player.y - 16 }
      : null
  state.boss.telegraphTargetX = snapshotTarget?.x ?? null
  state.boss.telegraphTargetY = snapshotTarget?.y ?? null
  state.boss.telegraphMarkers = buildTelegraphMarkers(state, state.boss.telegraphKind)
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
    updateForgeBossMovement(state, dt)
    return
  }

  updateTitanBossMovement(state, dt)
}

export function getBossFireCooldown(state: GameRuntime) {
  if (state.stageIndex === 0) {
    const baseCooldown = 940 * (isBossDesperate(state) ? 0.8 : 1)
    return Math.round(baseCooldown + (state.questionGateIndex === 0 ? 260 : 0))
  }

  if (state.stageIndex === 1) {
    return Math.round((isBossDesperate(state) ? 760 : 920))
  }

  return Math.round((isBossDesperate(state) ? 680 : 860))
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
      case 'forge-vertical-lock':
      case 'forge-horizontal-lock':
      case 'forge-sweep':
        return getForgeThreatLabel(state.boss.telegraphKind)
      case 'titan-summon':
      case 'titan-lightning-lock':
      case 'titan-chain-storm':
        return getTitanThreatLabel(state.boss.telegraphKind)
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
    case 'forge-vertical-lock':
    case 'forge-horizontal-lock':
    case 'forge-sweep':
      spawnForgePattern(state, pattern)
      break
    case 'titan-summon':
    case 'titan-lightning-lock':
    case 'titan-chain-storm':
      spawnTitanPattern(state, pattern)
      break
  }

  state.boss.attackCycle += 1
  state.boss.telegraphTargetX = null
  state.boss.telegraphTargetY = null
  state.boss.telegraphMarkers = []
}
