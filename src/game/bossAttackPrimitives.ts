import type { BossHazardStyle, GameRuntime } from './runtime'

export function pushBossBullet(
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

export function pushAimedBossBullet(
  state: GameRuntime,
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  speed: number,
  damage = 1,
  radius = 11,
  shape: 'saw' | 'ember' | 'grid' | 'slug' = 'saw',
  angleOffset = 0,
) {
  const angle = Math.atan2(targetY - y, targetX - x) + angleOffset
  pushBossBullet(state, x, y, angle, speed, damage, radius, shape)
}

export function pushStraightBossBullet(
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

export function pushColumnHazard(
  state: GameRuntime,
  x: number,
  width: number,
  topY: number,
  bottomY: number,
  color: string,
  ttlMs: number,
  damage = 1,
  options?: {
    style?: BossHazardStyle
    delayMs?: number
    vx?: number
    vy?: number
  },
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
    style: options?.style ?? 'laser',
    delayMs: options?.delayMs ?? 0,
    vx: options?.vx,
    vy: options?.vy,
  })
}

export function pushBeamHazard(
  state: GameRuntime,
  x: number,
  y: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  ttlMs: number,
  damage = 1,
  options?: {
    style?: BossHazardStyle
    delayMs?: number
    vx?: number
    vy?: number
  },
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
    style: options?.style ?? 'laser',
    delayMs: options?.delayMs ?? 0,
    vx: options?.vx,
    vy: options?.vy,
  })
}
