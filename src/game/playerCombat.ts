import { playSound } from '../lib/audio'
import {
  getEffectiveProjectileCount,
  getMainFireDamage,
  getMainFireCooldownMs,
  getWingmanBeamDamage,
  getWingmanSlots,
} from './playerBuild'
import {
  getPlayerBeamAccent,
  getPlayerBulletAccent,
} from './playerPalette'
import type { ResolvedWingmanCharge } from './battleFeedback'
import type { Bullet, GameRuntime, WingmanBeam } from './runtime'

const MAIN_PROJECTILE_SPEED = 660
const MAIN_PROJECTILE_TTL_MS = 1700
const MAIN_PROJECTILE_RADIUS = 7
const HUNTER_MISSILE_SPEED = 420
const HUNTER_MISSILE_TTL_MS = 2600
const HUNTER_MISSILE_RADIUS = 10

const WINGMAN_BEAM_TTL_MS = 240
export const WINGMAN_FIRE_COOLDOWN_MS = 2400
const HUNTER_MISSILE_COOLDOWN_MS_BY_LEVEL: Record<number, number> = {
  0: 999999,
  1: 3200,
  2: 2400,
}

const SPREAD_BY_PROJECTILE_COUNT: Record<number, number[]> = {
  1: [0],
  2: [-0.06, 0.06],
  3: [-0.12, 0, 0.12],
  4: [-0.18, -0.06, 0.06, 0.18],
  5: [-0.24, -0.12, 0, 0.12, 0.24],
  6: [-0.28, -0.16, -0.06, 0.06, 0.16, 0.28],
}

function getProjectileSpread(projectileCount: number) {
  return SPREAD_BY_PROJECTILE_COUNT[projectileCount] ?? SPREAD_BY_PROJECTILE_COUNT[6]
}

function pushMainProjectile(state: GameRuntime, x: number, y: number, angleOffset: number, damage: number) {
  state.bullets.push({
    x,
    y,
    vx: Math.sin(angleOffset) * MAIN_PROJECTILE_SPEED,
    vy: -Math.cos(angleOffset) * MAIN_PROJECTILE_SPEED,
    r: MAIN_PROJECTILE_RADIUS,
    damage,
    owner: 'player',
    ttlMs: MAIN_PROJECTILE_TTL_MS,
    shape: 'pulse',
    source: 'player',
    accent: getPlayerBulletAccent(damage),
  })
}

function getMissileSpreadX(missileLevel: number) {
  if (missileLevel >= 2) {
    return [-18, 18]
  }

  return [0]
}

export function getHunterMissileCooldownMs(missileLevel: number) {
  return HUNTER_MISSILE_COOLDOWN_MS_BY_LEVEL[missileLevel] ?? HUNTER_MISSILE_COOLDOWN_MS_BY_LEVEL[2]
}

function getHunterMissileDamage(state: GameRuntime) {
  return getMainFireDamage(state.player.build) + 3 + Math.max(0, state.player.build.missileLevel - 1)
}

function pushHunterMissile(
  state: GameRuntime,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  damage: number,
) {
  const dx = targetX - x
  const dy = targetY - y
  const distance = Math.hypot(dx, dy) || 1

  state.bullets.push({
    x,
    y,
    vx: (dx / distance) * HUNTER_MISSILE_SPEED,
    vy: (dy / distance) * HUNTER_MISSILE_SPEED,
    r: HUNTER_MISSILE_RADIUS,
    damage,
    owner: 'player',
    ttlMs: HUNTER_MISSILE_TTL_MS,
    shape: 'missile',
    source: 'missile',
    accent: getPlayerBulletAccent(damage),
  })
}

export function fireHunterMissiles(state: GameRuntime, target: { x: number; y: number }, silent?: boolean) {
  const missileLevel = state.player.build.missileLevel
  if (missileLevel <= 0) {
    return
  }

  const damage = getHunterMissileDamage(state)
  getMissileSpreadX(missileLevel).forEach((offsetX, index) => {
    pushHunterMissile(
      state,
      state.player.x + offsetX,
      state.player.y - 28 - index * 4,
      target.x,
      target.y,
      damage,
    )
  })

  if (!silent) {
    playSound('missile-launch')
  }
  state.player.missileCooldownMs = getHunterMissileCooldownMs(missileLevel)
}

export function updateHunterMissileTrajectory(
  bullet: Bullet,
  targetX: number,
  targetY: number,
  dtMs: number,
) {
  const speed = Math.hypot(bullet.vx, bullet.vy) || HUNTER_MISSILE_SPEED
  const dx = targetX - bullet.x
  const dy = targetY - bullet.y
  const distance = Math.hypot(dx, dy) || 1
  const desiredVx = (dx / distance) * speed
  const desiredVy = (dy / distance) * speed
  const turn = Math.min(1, dtMs / 220)

  bullet.vx += (desiredVx - bullet.vx) * turn
  bullet.vy += (desiredVy - bullet.vy) * turn
}

export function getWingmanWorldSlots(state: GameRuntime) {
  return getWingmanSlots(state.player.build, state.player.overdriveMs).map((slot, index) => ({
    id: `wingman-${index}`,
    temporary: slot.temporary,
    x: state.player.x + slot.xOffset,
    y: state.player.y + slot.yOffset,
  }))
}

export function firePlayerBurst(state: GameRuntime) {
  const projectileCount = getEffectiveProjectileCount(state.player.build, state.player.overdriveMs)
  const spread = getProjectileSpread(projectileCount)
  const damage = getMainFireDamage(state.player.build)

  spread.forEach((angleOffset, index) => {
    const xOffset = (index - (spread.length - 1) / 2) * 16
    pushMainProjectile(state, state.player.x + xOffset, state.player.y - 36, angleOffset, damage)
  })

  state.player.fireCooldownMs = getMainFireCooldownMs(state.player.build)
}

function createWingmanBeam(state: GameRuntime, x: number, y: number, temporary: boolean): WingmanBeam {
  return {
    x1: x,
    y1: y - 20,
    x2: state.boss.x,
    y2: state.boss.y + 18,
    ttlMs: WINGMAN_BEAM_TTL_MS,
    maxTtlMs: WINGMAN_BEAM_TTL_MS,
    damage: getWingmanBeamDamage(state.player.build),
    accent: getPlayerBeamAccent(temporary),
    temporary,
  }
}

function createWingmanBeamFromCharge(charge: ResolvedWingmanCharge): WingmanBeam {
  return {
    x1: charge.x,
    y1: charge.y - 20,
    x2: charge.targetX,
    y2: charge.targetY,
    ttlMs: WINGMAN_BEAM_TTL_MS,
    maxTtlMs: WINGMAN_BEAM_TTL_MS,
    damage: charge.damage,
    accent: charge.accent,
    temporary: charge.temporary,
  }
}

export function fireWingmanBurst(state: GameRuntime, silent?: boolean): WingmanBeam[] {
  const wingmanSlots = getWingmanWorldSlots(state)
  if (wingmanSlots.length === 0) {
    state.player.wingmanFireCooldownMs = WINGMAN_FIRE_COOLDOWN_MS
    return []
  }

  const beams = wingmanSlots.map((slot) => createWingmanBeam(state, slot.x, slot.y, slot.temporary))
  state.wingmanBeams.push(...beams)

  if (!silent) {
    playSound('wingman-beam')
  }
  state.player.wingmanFireCooldownMs = WINGMAN_FIRE_COOLDOWN_MS
  return beams
}

export function releaseWingmanCharge(state: GameRuntime, charge: ResolvedWingmanCharge) {
  const beam = createWingmanBeamFromCharge(charge)
  state.wingmanBeams.push(beam)
  playSound('wingman-beam')
  return beam
}
