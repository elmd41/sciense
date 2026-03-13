import type { GameRuntime } from './runtime'

export function triggerImpactEffect(
  state: GameRuntime,
  color: string,
  flashMs: number,
  shakeMs: number,
  shakePower: number,
) {
  state.impactFlashMs = Math.max(state.impactFlashMs, flashMs)
  state.impactFlashColor = color
  state.cameraShakeMs = Math.max(state.cameraShakeMs, shakeMs)
  state.cameraShakePower = Math.max(state.cameraShakePower, shakePower)
}

export function updateFeedbackEffects(state: GameRuntime, dtMs: number) {
  state.impactFlashMs = Math.max(0, state.impactFlashMs - dtMs)
  state.cameraShakeMs = Math.max(0, state.cameraShakeMs - dtMs)
  if (state.cameraShakeMs === 0) {
    state.cameraShakePower = 0
  }
}

export function getCameraOffset(state: GameRuntime) {
  if (state.cameraShakeMs <= 0 || state.cameraShakePower <= 0) {
    return { x: 0, y: 0 }
  }

  const intensity = Math.min(1, state.cameraShakeMs / 220)
  return {
    x: Math.sin(state.clockMs / 34) * state.cameraShakePower * intensity,
    y: Math.cos(state.clockMs / 27) * state.cameraShakePower * 0.7 * intensity,
  }
}
