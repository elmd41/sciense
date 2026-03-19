import { GAME_HEIGHT, GAME_WIDTH } from './config'

export interface GameViewport {
  x: number
  y: number
  width: number
  height: number
  scale: number
}

export function getGameViewport(canvasWidth: number, canvasHeight: number): GameViewport {
  const scale = Math.min(canvasWidth / GAME_WIDTH, canvasHeight / GAME_HEIGHT)
  const width = GAME_WIDTH * scale
  const height = GAME_HEIGHT * scale

  return {
    x: (canvasWidth - width) / 2,
    y: (canvasHeight - height) / 2,
    width,
    height,
    scale,
  }
}

export function getCanvasLogicalPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
) {
  const bounds = canvas.getBoundingClientRect()
  const canvasX = (clientX - bounds.left) * (canvas.width / Math.max(1, bounds.width))
  const canvasY = (clientY - bounds.top) * (canvas.height / Math.max(1, bounds.height))
  const viewport = getGameViewport(canvas.width, canvas.height)

  return {
    x: (canvasX - viewport.x) / viewport.scale,
    y: (canvasY - viewport.y) / viewport.scale,
    withinViewport:
      canvasX >= viewport.x &&
      canvasX <= viewport.x + viewport.width &&
      canvasY >= viewport.y &&
      canvasY <= viewport.y + viewport.height,
  }
}
