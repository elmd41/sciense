import { type GameRuntime } from './runtime'
import {
  drawBoss,
  drawBossTelegraph,
  drawBullets,
  drawHud,
  drawPlayer,
  drawPulses,
} from './rendering/combat'
import { getCameraOffset } from './feedback'
import { drawMenu } from './rendering/menu'
import {
  drawBanner,
  drawFinale,
  drawGameOver,
  drawQuestionHold,
  drawStageClear,
} from './rendering/overlays'
import { drawBackground, withAlpha } from './rendering/shared'

export function renderGame(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  if (state.scene === 'menu') {
    drawMenu(ctx, state)
    return
  }

  if (state.scene === 'finale') {
    drawFinale(ctx, state)
    return
  }

  const cameraOffset = getCameraOffset(state)
  ctx.save()
  ctx.translate(cameraOffset.x, cameraOffset.y)
  drawBackground(ctx, state)
  drawBossTelegraph(ctx, state)
  drawBoss(ctx, state)
  drawBullets(ctx, state)
  drawPlayer(ctx, state)
  drawPulses(ctx, state)
  drawHud(ctx, state)
  drawBanner(ctx, state)
  drawQuestionHold(ctx, state)

  if (state.scene === 'stage-clear') {
    drawStageClear(ctx)
  }

  if (state.scene === 'game-over') {
    drawGameOver(ctx, state)
  }
  ctx.restore()

  if (state.impactFlashMs > 0) {
    const alpha = Math.min(0.26, state.impactFlashMs / 900)
    ctx.fillStyle = withAlpha(state.impactFlashColor, alpha)
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  }
}
