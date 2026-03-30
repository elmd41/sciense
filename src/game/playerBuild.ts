export interface PlayerBuildState {
  projectileCount: number
  wingmanCount: number
  fireRateLevel: number
  damageLevel: number
  missileLevel: number
}

export interface WingmanSlot {
  xOffset: number
  yOffset: number
  temporary: boolean
}

export const BASE_PLAYER_HP = 5
export const BASE_PLAYER_MAX_HP = 5
export const MAX_PLAYER_HP = 15

export const BASE_PROJECTILE_COUNT = 1
export const MAX_PROJECTILE_COUNT = 4
export const MAX_WINGMAN_COUNT = 2
export const MAX_FIRE_RATE_LEVEL = 3
export const MAX_DAMAGE_LEVEL = 3
export const MAX_MISSILE_LEVEL = 2

export const OVERDRIVE_PROJECTILE_BONUS = 2
export const OVERDRIVE_WINGMAN_BONUS = 2
export const WINGMAN_BEAM_DAMAGE_MULTIPLIER = 3

export const BASE_MAIN_FIRE_DAMAGE = 3
export const BASE_WINGMAN_DAMAGE = 2
export const BASE_MAIN_FIRE_COOLDOWN_MS = 206
export const FIRE_RATE_STEP_MS = 24

const PERMANENT_WINGMAN_LAYOUTS: Record<number, WingmanSlot[]> = {
  0: [],
  1: [{ xOffset: -86, yOffset: 10, temporary: false }],
  2: [
    { xOffset: -86, yOffset: 10, temporary: false },
    { xOffset: 86, yOffset: 10, temporary: false },
  ],
}

const TEMPORARY_WINGMAN_LAYOUTS: WingmanSlot[] = [
  { xOffset: -154, yOffset: 32, temporary: true },
  { xOffset: 154, yOffset: 32, temporary: true },
]

export function createPlayerBuildState(): PlayerBuildState {
  return {
    projectileCount: BASE_PROJECTILE_COUNT,
    wingmanCount: 0,
    fireRateLevel: 0,
    damageLevel: 0,
    missileLevel: 0,
  }
}

export function hasOverdrive(overdriveMs: number) {
  return overdriveMs > 0
}

export function getTemporaryProjectileBonus(overdriveMs: number) {
  return hasOverdrive(overdriveMs) ? OVERDRIVE_PROJECTILE_BONUS : 0
}

export function getTemporaryWingmanBonus(overdriveMs: number) {
  return hasOverdrive(overdriveMs) ? OVERDRIVE_WINGMAN_BONUS : 0
}

export function getEffectiveProjectileCount(build: PlayerBuildState, overdriveMs: number) {
  return build.projectileCount + getTemporaryProjectileBonus(overdriveMs)
}

export function getEffectiveWingmanCount(build: PlayerBuildState, overdriveMs: number) {
  return build.wingmanCount + getTemporaryWingmanBonus(overdriveMs)
}

export function getMainFireCooldownMs(build: PlayerBuildState) {
  return BASE_MAIN_FIRE_COOLDOWN_MS - build.fireRateLevel * FIRE_RATE_STEP_MS
}

export function getMainFireDamage(build: PlayerBuildState) {
  return BASE_MAIN_FIRE_DAMAGE + build.damageLevel
}

export function getWingmanDamage(build: PlayerBuildState) {
  return BASE_WINGMAN_DAMAGE + build.damageLevel
}

export function getWingmanBeamDamage(build: PlayerBuildState) {
  return getMainFireDamage(build) * WINGMAN_BEAM_DAMAGE_MULTIPLIER
}

export function getWingmanSlots(build: PlayerBuildState, overdriveMs: number) {
  const permanentSlots = PERMANENT_WINGMAN_LAYOUTS[build.wingmanCount] ?? PERMANENT_WINGMAN_LAYOUTS[0]
  const temporarySlots = TEMPORARY_WINGMAN_LAYOUTS.slice(0, getTemporaryWingmanBonus(overdriveMs))
  return [...permanentSlots, ...temporarySlots]
}
