import { GAME_WIDTH, PLAYER_MAX_X, PLAYER_MAX_Y, PLAYER_MIN_X, PLAYER_MIN_Y } from './config'
import { pushBeamHazard } from './bossAttackPrimitives'
import { clamp, type BossPattern, type BossTelegraphMarker, type GameRuntime } from './runtime'
import { isBossDesperate } from './bossPhase'

const FORGE_LOCK_DAMAGE = 1
const FORGE_LOCK_TTL_MS = 900
const FORGE_SWEEP_TTL_MS = 1500
const FORGE_SWEEP_DELAY_MS = 220
const FORGE_SWEEP_WIDTH = 56
const FORGE_SWEEP_MIN_CLEARANCE = 100
const FORGE_SWEEP_TRAVEL_X = (PLAYER_MAX_X - PLAYER_MIN_X) * 0.66
const FORGE_SWEEP_TRAVEL_Y = (PLAYER_MAX_Y - PLAYER_MIN_Y) * 0.66
const FORGE_VERTICAL_LANE_COUNT = 11
const FORGE_HORIZONTAL_BAND_COUNT = 8

type ForgePattern = 'forge-vertical-lock' | 'forge-horizontal-lock' | 'forge-sweep'

function buildAxisMarkers(min: number, max: number, count: number, edgeInset: number) {
  const usableMin = min + edgeInset
  const usableMax = max - edgeInset
  const distance = usableMax - usableMin
  if (count <= 1 || distance <= 0) {
    return [min + (max - min) / 2]
  }

  return Array.from({ length: count }, (_, index) => usableMin + (distance * index) / (count - 1))
}

function findNearestIndex(value: number, coords: readonly number[]) {
  return coords.reduce((bestIndex, coord, index) => {
    const bestDistance = Math.abs(coords[bestIndex] - value)
    const nextDistance = Math.abs(coord - value)
    return nextDistance < bestDistance ? index : bestIndex
  }, 0)
}

function resolveDuplicateIndexes(indexes: number[], totalCount: number) {
  const used = new Set<number>()
  return indexes.map((index) => {
    if (!used.has(index)) {
      used.add(index)
      return index
    }

    for (let radius = 1; radius < totalCount; radius += 1) {
      const left = index - radius
      const right = index + radius
      if (left >= 0 && !used.has(left)) {
        used.add(left)
        return left
      }
      if (right < totalCount && !used.has(right)) {
        used.add(right)
        return right
      }
    }

    return index
  })
}

function nudgeSafeIndexesForMovement(
  safeIndexes: number[],
  totalCount: number,
  playerIndex: number,
) {
  if (!safeIndexes.includes(playerIndex) || totalCount <= safeIndexes.length) {
    return safeIndexes
  }

  if (Math.random() >= 0.72) {
    return safeIndexes
  }

  const used = new Set(safeIndexes)
  const replacementOrder = Array.from({ length: totalCount }, (_, index) => index)
    .filter((index) => !used.has(index))
    .sort((left, right) => Math.abs(left - playerIndex) - Math.abs(right - playerIndex))
    .reverse()

  const replacement = replacementOrder[0]
  if (replacement === undefined) {
    return safeIndexes
  }

  return safeIndexes
    .map((index) => (index === playerIndex ? replacement : index))
    .sort((left, right) => left - right)
}

function buildSpreadSafeIndexes(
  totalCount: number,
  safeCount: number,
  playerIndex: number,
  jitterRange: number,
) {
  const anchors = Array.from({ length: safeCount }, (_, index) => {
    const base = ((index + 0.5) * totalCount) / safeCount - 0.5
    const jitter = Math.round((Math.random() * 2 - 1) * jitterRange)
    return clamp(Math.round(base + jitter), 0, totalCount - 1)
  })

  const uniqueAnchors = resolveDuplicateIndexes(anchors, totalCount)
    .sort((left, right) => left - right)

  return nudgeSafeIndexesForMovement(uniqueAnchors, totalCount, playerIndex)
}

function getForgeVerticalLanes() {
  return buildAxisMarkers(PLAYER_MIN_X, PLAYER_MAX_X, FORGE_VERTICAL_LANE_COUNT, 40)
}

function getForgeHorizontalBands() {
  return buildAxisMarkers(PLAYER_MIN_Y, PLAYER_MAX_Y, FORGE_HORIZONTAL_BAND_COUNT, 28)
}

function getForgeSafeVerticalIndexes(state: GameRuntime) {
  const lanes = getForgeVerticalLanes()
  const playerLane = findNearestIndex(state.player.x, lanes)
  return buildSpreadSafeIndexes(
    lanes.length,
    isBossDesperate(state) ? 4 : 5,
    playerLane,
    1,
  )
}

function getForgeSafeHorizontalIndexes(state: GameRuntime) {
  const bands = getForgeHorizontalBands()
  const playerBand = findNearestIndex(state.player.y, bands)
  return buildSpreadSafeIndexes(
    bands.length,
    isBossDesperate(state) ? 2 : 3,
    playerBand,
    1,
  )
}

function createForgeVerticalMarkers(state: GameRuntime): BossTelegraphMarker[] {
  const verticalLanes = getForgeVerticalLanes()
  const safeIndexes = new Set(getForgeSafeVerticalIndexes(state))
  return verticalLanes
    .filter((_, index) => !safeIndexes.has(index))
    .map((laneX) => ({
      kind: 'vertical-lock',
      x: laneX,
      y: PLAYER_MIN_Y - 52,
      x2: laneX,
      y2: PLAYER_MAX_Y + 24,
      width: isBossDesperate(state) ? 34 : 30,
      color: '#ffc16b',
      orientation: 'vertical',
    }))
}

function createForgeHorizontalMarkers(state: GameRuntime): BossTelegraphMarker[] {
  const horizontalBands = getForgeHorizontalBands()
  const safeIndexes = new Set(getForgeSafeHorizontalIndexes(state))
  return horizontalBands
    .filter((_, index) => !safeIndexes.has(index))
    .map((bandY) => ({
      kind: 'horizontal-lock',
      x: PLAYER_MIN_X - 36,
      y: bandY,
      x2: PLAYER_MAX_X + 36,
      y2: bandY,
      width: isBossDesperate(state) ? 42 : 36,
      color: '#ffc16b',
      orientation: 'horizontal',
    }))
}

function createVerticalSweepMarker(x: number, vx: number, delayMs = 0): BossTelegraphMarker {
  return {
    kind: 'sweep',
    x,
    y: PLAYER_MIN_Y - 52,
    x2: x,
    y2: PLAYER_MAX_Y + 24,
    width: FORGE_SWEEP_WIDTH,
    color: '#ffb861',
    orientation: 'vertical',
    delayMs,
    vx,
    vy: 0,
  }
}

function createHorizontalSweepMarker(y: number, vy: number, delayMs = 0): BossTelegraphMarker {
  return {
    kind: 'sweep',
    x: PLAYER_MIN_X - 36,
    y,
    x2: PLAYER_MAX_X + 36,
    y2: y,
    width: FORGE_SWEEP_WIDTH,
    color: '#ffb861',
    orientation: 'horizontal',
    delayMs,
    vx: 0,
    vy,
  }
}

function createForgeSweepMarkers(state: GameRuntime): BossTelegraphMarker[] {
  const desperate = isBossDesperate(state)
  const useVertical = Math.random() < 0.5
  const markers: BossTelegraphMarker[] = []

  if (useVertical) {
    const fromLeft = Math.random() < 0.5
    const startX = fromLeft ? PLAYER_MIN_X - 24 : PLAYER_MAX_X + 24
    const vx = (fromLeft ? 1 : -1) * (FORGE_SWEEP_TRAVEL_X / (FORGE_SWEEP_TTL_MS / 1000))
    const fallbackX = fromLeft ? PLAYER_MIN_X + 80 : PLAYER_MAX_X - 80
    const safeStartX =
      Math.abs(startX - state.player.x) >= FORGE_SWEEP_MIN_CLEARANCE ? startX : fallbackX
    markers.push(createVerticalSweepMarker(safeStartX, vx))
    if (desperate) {
      const secondStartX = fromLeft ? PLAYER_MAX_X + 24 : PLAYER_MIN_X - 24
      markers.push(createVerticalSweepMarker(secondStartX, -vx, FORGE_SWEEP_DELAY_MS))
    }
    return markers
  }

  const fromTop = Math.random() < 0.5
  const startY = fromTop ? PLAYER_MIN_Y - 36 : PLAYER_MAX_Y + 36
  const vy = (fromTop ? 1 : -1) * (FORGE_SWEEP_TRAVEL_Y / (FORGE_SWEEP_TTL_MS / 1000))
  const fallbackY = fromTop ? PLAYER_MIN_Y + 90 : PLAYER_MAX_Y - 90
  const safeStartY =
    Math.abs(startY - state.player.y) >= FORGE_SWEEP_MIN_CLEARANCE ? startY : fallbackY
  markers.push(createHorizontalSweepMarker(safeStartY, vy))
  if (desperate) {
    const secondStartY = fromTop ? PLAYER_MAX_Y + 36 : PLAYER_MIN_Y - 36
    markers.push(createHorizontalSweepMarker(secondStartY, -vy, FORGE_SWEEP_DELAY_MS))
  }
  return markers
}

export function getForgePatternPool(desperate: boolean): readonly BossPattern[] {
  return desperate
    ? ['forge-vertical-lock', 'forge-horizontal-lock', 'forge-sweep', 'forge-vertical-lock', 'forge-sweep']
    : ['forge-vertical-lock', 'forge-horizontal-lock', 'forge-vertical-lock', 'forge-horizontal-lock', 'forge-sweep']
}

export function buildForgeTelegraphMarkers(state: GameRuntime, pattern: ForgePattern): BossTelegraphMarker[] {
  switch (pattern) {
    case 'forge-vertical-lock':
      return createForgeVerticalMarkers(state)
    case 'forge-horizontal-lock':
      return createForgeHorizontalMarkers(state)
    case 'forge-sweep':
      return createForgeSweepMarkers(state)
  }
}

export function getForgeTelegraphDuration(pattern: ForgePattern) {
  switch (pattern) {
    case 'forge-vertical-lock':
      return 760
    case 'forge-horizontal-lock':
      return 720
    case 'forge-sweep':
      return 620
  }
}

export function getForgeThreatLabel(pattern: ForgePattern | null) {
  switch (pattern) {
    case 'forge-vertical-lock':
      return '重锤纵向封区'
    case 'forge-horizontal-lock':
      return '重锤横向熔线'
    case 'forge-sweep':
      return '重锤熔流扫射'
    default:
      return '重锤校准'
  }
}

export function spawnForgePattern(state: GameRuntime, pattern: ForgePattern) {
  state.boss.telegraphMarkers.forEach((marker) => {
    if (marker.kind !== 'vertical-lock' && marker.kind !== 'horizontal-lock' && marker.kind !== 'sweep') {
      return
    }

    pushBeamHazard(
      state,
      marker.x,
      marker.y,
      marker.x2 ?? marker.x,
      marker.y2 ?? marker.y,
      marker.width,
      marker.color,
      FORGE_SWEEP_TTL_MS,
      FORGE_LOCK_DAMAGE,
      {
        style: marker.kind === 'sweep' ? 'sweep' : 'laser',
        delayMs: marker.delayMs ?? 0,
        vx: marker.kind === 'sweep' ? marker.vx ?? 0 : 0,
        vy: marker.kind === 'sweep' ? marker.vy ?? 0 : 0,
      },
    )
  })

  if (pattern !== 'forge-sweep') {
    state.bossHazards = state.bossHazards.map((hazard) =>
      hazard.style === 'sweep'
        ? hazard
        : {
            ...hazard,
            ttlMs: FORGE_LOCK_TTL_MS,
            maxTtlMs: FORGE_LOCK_TTL_MS,
          },
    )
  }
}

export function updateForgeBossMovement(state: GameRuntime, dt: number) {
  const desperate = isBossDesperate(state)
  const lateralAmplitude = desperate ? 186 : 148
  const targetX = clamp(
    GAME_WIDTH / 2 + Math.sin(state.clockMs / (state.boss.telegraphKind === 'forge-sweep' ? 560 : 760)) * lateralAmplitude,
    520,
    1080,
  )
  const targetY = 154 + Math.sin(state.clockMs / (desperate ? 280 : 420)) * (desperate ? 18 : 12)
  state.boss.x = clamp(state.boss.x + (targetX - state.boss.x) * Math.min(1, dt * 4.8), 500, 1100)
  state.boss.y = state.boss.y + (targetY - state.boss.y) * Math.min(1, dt * 5.4)
}
