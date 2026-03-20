import { GAME_WIDTH, PLAYER_MAX_X, PLAYER_MAX_Y, PLAYER_MIN_X, PLAYER_MIN_Y } from './config'
import { pushAimedBossBullet, pushColumnHazard } from './bossAttackPrimitives'
import { addPulse, lerp, type BossPattern, type BossTelegraphMarker, type GameRuntime } from './runtime'
import { isBossDesperate } from './bossPhase'

const TITAN_DRONE_SLOTS = [
  { x: 432, y: 320 },
  { x: 1168, y: 320 },
  { x: 800, y: 408 },
] as const
const TITAN_DRONE_ORIGINS = [
  { x: PLAYER_MIN_X - 140, y: 236 },
  { x: PLAYER_MAX_X + 140, y: 236 },
  { x: GAME_WIDTH / 2, y: 108 },
] as const
const TITAN_DRONE_RADIUS = 24
const TITAN_DRONE_HP = 7
const TITAN_DRONE_BULLET_SPEED = 280
const TITAN_STORM_DAMAGE = 2
const TITAN_STORM_ROWS = 3
const TITAN_STORM_COLUMNS = 4
const TITAN_STORM_GAP_X = 26
const TITAN_STORM_GAP_Y = 22
const TITAN_STORM_STRIKE_TTL_MS = 420
const TITAN_STORM_CHAIN_DELAY_MS = 180
const TITAN_STORM_IMPACT_HOLD_MS = 340

type TitanPattern = 'titan-summon' | 'titan-lightning-lock' | 'titan-chain-storm'

interface StormCell {
  index: number
  row: number
  col: number
  x: number
  y: number
  width: number
  height: number
}

function getTitanLightningSafeCount(state: GameRuntime, chainStorm: boolean) {
  if (chainStorm) {
    return isBossDesperate(state) ? 2 : 3
  }

  return isBossDesperate(state) ? 3 : 4
}

export function getTitanDroneMaxCount(state: GameRuntime) {
  return isBossDesperate(state) ? 3 : 2
}

export function getTitanDroneFireCooldown(state: GameRuntime) {
  return isBossDesperate(state) ? 1200 : 1600
}

function getMissingTitanSlots(state: GameRuntime) {
  const occupied = new Set(state.enemyDrones.map((drone) => drone.slot))
  const maxCount = getTitanDroneMaxCount(state)
  return TITAN_DRONE_SLOTS.map((_, index) => index)
    .slice(0, maxCount)
    .filter((slot) => !occupied.has(slot))
}

function createTitanSummonMarkers(state: GameRuntime): BossTelegraphMarker[] {
  const missingSlots = getMissingTitanSlots(state)
  const summonCount = Math.min(missingSlots.length, isBossDesperate(state) ? 2 : 1)
  return missingSlots.slice(0, summonCount).map((slot) => ({
    kind: 'drone-slot',
    x: TITAN_DRONE_SLOTS[slot]?.x ?? GAME_WIDTH / 2,
    y: TITAN_DRONE_SLOTS[slot]?.y ?? 340,
    width: TITAN_DRONE_RADIUS,
    color: '#9bfec9',
    slot,
  }))
}

function distanceSq(leftX: number, leftY: number, rightX: number, rightY: number) {
  const dx = leftX - rightX
  const dy = leftY - rightY
  return dx * dx + dy * dy
}

function buildStormCells(): StormCell[] {
  const arenaWidth = PLAYER_MAX_X - PLAYER_MIN_X
  const arenaHeight = PLAYER_MAX_Y - PLAYER_MIN_Y
  const cellWidth = (arenaWidth - TITAN_STORM_GAP_X * (TITAN_STORM_COLUMNS - 1)) / TITAN_STORM_COLUMNS
  const cellHeight = (arenaHeight - TITAN_STORM_GAP_Y * (TITAN_STORM_ROWS - 1)) / TITAN_STORM_ROWS
  const cells: StormCell[] = []

  for (let row = 0; row < TITAN_STORM_ROWS; row += 1) {
    for (let col = 0; col < TITAN_STORM_COLUMNS; col += 1) {
      const left = PLAYER_MIN_X + col * (cellWidth + TITAN_STORM_GAP_X)
      const top = PLAYER_MIN_Y + row * (cellHeight + TITAN_STORM_GAP_Y)
      cells.push({
        index: row * TITAN_STORM_COLUMNS + col,
        row,
        col,
        x: left + cellWidth / 2,
        y: top + cellHeight / 2,
        width: cellWidth,
        height: cellHeight,
      })
    }
  }

  return cells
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

function buildSpreadIndexes(totalCount: number, count: number, playerIndex: number, jitterRange: number) {
  const anchors = Array.from({ length: count }, (_, index) => {
    const base = ((index + 0.5) * totalCount) / count - 0.5
    const jitter = Math.round((Math.random() * 2 - 1) * jitterRange)
    return Math.max(0, Math.min(totalCount - 1, Math.round(base + jitter)))
  })

  const unique = resolveDuplicateIndexes(anchors, totalCount).sort((left, right) => left - right)
  if (!unique.includes(playerIndex) || totalCount <= count || Math.random() >= 0.7) {
    return unique
  }

  const replacement = Array.from({ length: totalCount }, (_, index) => index)
    .filter((index) => !unique.includes(index))
    .sort((left, right) => Math.abs(right - playerIndex) - Math.abs(left - playerIndex))[0]

  if (replacement === undefined) {
    return unique
  }

  return unique
    .map((index) => (index === playerIndex ? replacement : index))
    .sort((left, right) => left - right)
}

function getNearestStormCellIndex(state: GameRuntime, cells: readonly StormCell[]) {
  return cells.reduce((bestIndex, cell, index) => {
    const best = cells[bestIndex]
    const bestDistance = distanceSq(best.x, best.y, state.player.x, state.player.y)
    const nextDistance = distanceSq(cell.x, cell.y, state.player.x, state.player.y)
    return nextDistance < bestDistance ? index : bestIndex
  }, 0)
}

function buildStormDangerCells(state: GameRuntime, chainStorm: boolean) {
  const cells = buildStormCells()
  const playerCellIndex = getNearestStormCellIndex(state, cells)
  const safeIndexes = new Set(
    buildSpreadIndexes(
      cells.length,
      getTitanLightningSafeCount(state, chainStorm),
      playerCellIndex,
      1,
    ),
  )

  const rowOrder = Math.random() < 0.5 ? [0, 1, 2] : [2, 1, 0]
  return cells
    .filter((cell) => !safeIndexes.has(cell.index))
    .map((cell) => ({
      ...cell,
      chainIndex: chainStorm ? rowOrder.indexOf(cell.row) : 0,
    }))
}

function createTitanLightningMarkers(state: GameRuntime, chainStorm: boolean): BossTelegraphMarker[] {
  return buildStormDangerCells(state, chainStorm).map((cell) => ({
    kind: 'lightning-target',
    x: cell.x,
    y: cell.y,
    width: cell.width,
    height: cell.height,
    color: '#9bfec9',
    chainIndex: cell.chainIndex,
  }))
}

export function getTitanPatternPool(desperate: boolean): readonly BossPattern[] {
  return desperate
    ? ['titan-summon', 'titan-lightning-lock', 'titan-chain-storm', 'titan-summon', 'titan-lightning-lock']
    : ['titan-summon', 'titan-lightning-lock', 'titan-summon', 'titan-chain-storm', 'titan-lightning-lock']
}

export function buildTitanTelegraphMarkers(state: GameRuntime, pattern: TitanPattern): BossTelegraphMarker[] {
  switch (pattern) {
    case 'titan-summon':
      return createTitanSummonMarkers(state)
    case 'titan-lightning-lock':
      return createTitanLightningMarkers(state, false)
    case 'titan-chain-storm':
      return createTitanLightningMarkers(state, true)
  }
}

export function getTitanTelegraphDuration(pattern: TitanPattern) {
  switch (pattern) {
    case 'titan-summon':
      return 640
    case 'titan-lightning-lock':
      return 780
    case 'titan-chain-storm':
      return 860
  }
}

export function getTitanThreatLabel(pattern: TitanPattern | null) {
  switch (pattern) {
    case 'titan-summon':
      return '中枢召唤部署'
    case 'titan-lightning-lock':
      return '中枢雷区接管'
    case 'titan-chain-storm':
      return '中枢连锁雷暴'
    default:
      return '中枢布控'
  }
}

function spawnTitanDrone(state: GameRuntime, slot: number) {
  const target = TITAN_DRONE_SLOTS[slot]
  const origin = TITAN_DRONE_ORIGINS[slot]
  if (!target || !origin) {
    return
  }

  state.enemyDrones.push({
    id: `titan-drone-${state.clockMs}-${slot}-${Math.random().toString(36).slice(2, 7)}`,
    x: origin.x,
    y: origin.y,
    targetX: target.x,
    targetY: target.y,
    r: TITAN_DRONE_RADIUS,
    hp: TITAN_DRONE_HP,
    maxHp: TITAN_DRONE_HP,
    fireCooldownMs: 780 + slot * 120,
    entranceMs: 420,
    slot,
    phaseScaled: isBossDesperate(state),
    hitFlashMs: 0,
  })
  addPulse(state, target.x, target.y, '#9bfec9', 42)
}

export function spawnTitanPattern(state: GameRuntime, pattern: TitanPattern) {
  if (pattern === 'titan-summon') {
    state.boss.telegraphMarkers.forEach((marker) => {
      if (marker.kind === 'drone-slot' && marker.slot !== undefined) {
        spawnTitanDrone(state, marker.slot)
      }
    })
    return
  }

  const lastChainIndex = Math.max(
    0,
    ...state.boss.telegraphMarkers.map((marker) => marker.chainIndex ?? 0),
  )
  state.boss.telegraphMarkers.forEach((marker) => {
    if (marker.kind !== 'lightning-target') {
      return
    }

    const strikeDelayMs =
      pattern === 'titan-chain-storm' ? (marker.chainIndex ?? 0) * TITAN_STORM_CHAIN_DELAY_MS : 0

    state.lightningTargets.push({
      id: `lightning-${state.clockMs}-${marker.x}-${marker.y}`,
      x: marker.x,
      y: marker.y,
      width: marker.width,
      height: marker.height ?? 0,
      ttlMs: strikeDelayMs + TITAN_STORM_STRIKE_TTL_MS + TITAN_STORM_IMPACT_HOLD_MS,
      maxTtlMs: strikeDelayMs + TITAN_STORM_STRIKE_TTL_MS + TITAN_STORM_IMPACT_HOLD_MS,
      strikeDelayMs,
      chainIndex: marker.chainIndex ?? 0,
      struck: false,
      impactMs: 0,
      syncFireOnResolve:
        pattern === 'titan-chain-storm' &&
        (marker.chainIndex ?? 0) === lastChainIndex &&
        state.enemyDrones.length > 0,
    })
  })
}

export function updateTitanBossMovement(state: GameRuntime, dt: number) {
  const desperate = isBossDesperate(state)

  if (state.boss.telegraphKind === 'titan-summon') {
    state.boss.x = lerp(state.boss.x, GAME_WIDTH / 2, Math.min(1, dt * 4))
    state.boss.y = lerp(state.boss.y, 154, Math.min(1, dt * 4.8))
    return
  }

  const targetX = 800 + Math.sin(state.clockMs / (desperate ? 480 : 720)) * (desperate ? 250 : 210)
  const targetY = 170 + Math.cos(state.clockMs / (desperate ? 280 : 420)) * (desperate ? 46 : 34)
  state.boss.x = lerp(state.boss.x, targetX, Math.min(1, dt * (desperate ? 4.8 : 3.4)))
  state.boss.y = lerp(state.boss.y, targetY, Math.min(1, dt * (desperate ? 5.4 : 3.8)))
}

export function updateEnemyDrones(state: GameRuntime, dtMs: number) {
  const dt = dtMs / 1000
  state.enemyDrones.forEach((drone) => {
    drone.entranceMs = Math.max(0, drone.entranceMs - dtMs)
    drone.hitFlashMs = Math.max(0, drone.hitFlashMs - dtMs)
    drone.fireCooldownMs = Math.max(0, drone.fireCooldownMs - dtMs)
    drone.x = lerp(drone.x, drone.targetX, Math.min(1, dt * 4.6))
    drone.y = lerp(drone.y, drone.targetY, Math.min(1, dt * 5.2))
  })
}

function fireEnemyDroneBurst(
  state: GameRuntime,
  drone: GameRuntime['enemyDrones'][number],
  targetX: number,
  targetY: number,
) {
  ;[-0.08, 0.08].forEach((offset, index) => {
    pushAimedBossBullet(
      state,
      drone.x,
      drone.y + 12,
      targetX,
      targetY,
      TITAN_DRONE_BULLET_SPEED + index * 18,
      1,
      10,
      'grid',
      offset,
    )
  })
  drone.fireCooldownMs = getTitanDroneFireCooldown(state)
}

export function fireReadyEnemyDrones(state: GameRuntime) {
  state.enemyDrones.forEach((drone) => {
    if (drone.entranceMs <= 0 && drone.fireCooldownMs <= 0 && drone.hp > 0) {
      fireEnemyDroneBurst(state, drone, state.player.x, state.player.y - 10)
    }
  })
}

export function fireAllEnemyDrones(state: GameRuntime) {
  state.enemyDrones.forEach((drone) => {
    if (drone.hp > 0) {
      fireEnemyDroneBurst(state, drone, state.player.x, state.player.y - 10)
    }
  })
}

export function tryDamageEnemyDrone(
  state: GameRuntime,
  x: number,
  y: number,
  radius: number,
  damage: number,
) {
  const hitDrone = state.enemyDrones.find((drone) => {
    const hitRadius = drone.r + radius
    return distanceSq(drone.x, drone.y, x, y) <= hitRadius * hitRadius
  })

  if (!hitDrone) {
    return null
  }

  return applyDamageToEnemyDrone(state, hitDrone, damage)
}

function applyDamageToEnemyDrone(
  state: GameRuntime,
  drone: GameRuntime['enemyDrones'][number],
  damage: number,
) {
  drone.hp = Math.max(0, drone.hp - damage)
  drone.hitFlashMs = 140
  addPulse(state, drone.x, drone.y, '#9bfec9', drone.hp <= 0 ? 44 : 24)
  const result = {
    id: drone.id,
    x: drone.x,
    y: drone.y,
    destroyed: drone.hp <= 0,
  }

  if (drone.hp <= 0) {
    state.enemyDrones = state.enemyDrones.filter((candidate) => candidate.id !== drone.id)
  }

  return result
}

export function damageEnemyDronesInRadius(
  state: GameRuntime,
  x: number,
  y: number,
  radius: number,
  damage: number,
  excludeId?: string,
) {
  const targets = state.enemyDrones.filter((drone) => {
    if (drone.id === excludeId) {
      return false
    }

    const hitRadius = drone.r + radius
    return distanceSq(drone.x, drone.y, x, y) <= hitRadius * hitRadius
  })

  return targets.map((drone) => applyDamageToEnemyDrone(state, drone, damage))
}

export function updateLightningTargets(state: GameRuntime, dtMs: number) {
  let shouldSyncFire = false
  const nextTargets = []

  for (const target of state.lightningTargets) {
    target.ttlMs = Math.max(0, target.ttlMs - dtMs)
    if (!target.struck) {
      target.strikeDelayMs -= dtMs
      if (target.strikeDelayMs <= 0) {
        target.struck = true
        target.impactMs = TITAN_STORM_STRIKE_TTL_MS
        pushColumnHazard(
          state,
          target.x,
          target.width,
          target.y - target.height / 2,
          target.y + target.height / 2,
          '#9bfec9',
          TITAN_STORM_STRIKE_TTL_MS,
          TITAN_STORM_DAMAGE,
          { style: 'lightning' },
        )
        addPulse(state, target.x, target.y, '#9bfec9', Math.max(target.width, target.height) * 0.46)
        if (target.syncFireOnResolve) {
          shouldSyncFire = true
        }
      }
    } else {
      target.impactMs = Math.max(0, target.impactMs - dtMs)
    }

    if ((!target.struck && target.ttlMs > 0) || (target.struck && target.impactMs > 0)) {
      nextTargets.push(target)
    }
  }

  state.lightningTargets = nextTargets

  if (shouldSyncFire && state.enemyDrones.length > 0) {
    fireAllEnemyDrones(state)
  }
}
