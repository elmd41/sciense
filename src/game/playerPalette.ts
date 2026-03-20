export const PLAYER_ACCENT = '#b57cff'
export const PLAYER_ACCENT_BRIGHT = '#d9b8ff'
export const PLAYER_CORE = '#f4ecff'
export const PLAYER_DARK = '#211537'
export const PLAYER_ENGINE = '#a864ff'
export const PLAYER_WARNING = '#ffc16b'

export function getPlayerBeamAccent(temporary: boolean) {
  return temporary ? PLAYER_WARNING : PLAYER_ACCENT
}

export function getPlayerBulletAccent(damage: number) {
  return damage >= 7 ? PLAYER_ACCENT_BRIGHT : PLAYER_ACCENT
}
