import { type GameRuntime } from './runtime'
import {
  drawBoss,
  drawBossHazards,
  drawBossTelegraph,
  drawBullets,
  drawEnemyDrones,
  drawHud,
  drawLightningTargets,
  drawPlayer,
  drawPulses,
  drawWingmanBeams,
} from './rendering/combat'
import { drawStageEnemies } from './rendering/stageEnemies'
import { getCameraOffset } from './feedback'
import { drawMenu } from './rendering/menu'
import { drawBossDialogue } from './rendering/bossDialogue'
import {
  drawBanner,
  drawFinale,
  drawGameOver,
  drawQuestionHold,
  drawStageIntro,
  drawStageClear,
} from './rendering/overlays'
import { drawCombatFeedbackWorld, drawRewardToast } from './rendering/feedback'
import { drawBackground, drawFullscreenBackdrop, withAlpha } from './rendering/shared'
import { getGameViewport } from './viewport'

function drawOverdriveOverlay(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const pulse = (Math.sin(state.clockMs / 120) + 1) * 0.5
  const alpha = Math.min(1, state.player.overdriveMs / 10000)
  const glow = ctx.createRadialGradient(
    ctx.canvas.width / 2,
    ctx.canvas.height * 0.68,
    120,
    ctx.canvas.width / 2,
    ctx.canvas.height * 0.52,
    ctx.canvas.width * 0.7,
  )
  glow.addColorStop(0, `rgba(255, 243, 214, ${0.025 + alpha * 0.05})`)
  glow.addColorStop(0.45, `rgba(255, 193, 107, ${0.02 + alpha * 0.04})`)
  glow.addColorStop(1, 'rgba(255, 193, 107, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  ctx.strokeStyle = `rgba(255,193,107,${0.08 + alpha * 0.09 + pulse * 0.03})`
  ctx.lineWidth = 10
  ctx.strokeRect(10, 10, ctx.canvas.width - 20, ctx.canvas.height - 20)

  ctx.strokeStyle = `rgba(255,245,223,${0.035 + alpha * 0.05})`
  ctx.lineWidth = 2
  for (let y = 54; y < ctx.canvas.height; y += 66) {
    ctx.beginPath()
    ctx.moveTo(28, y + pulse * 4)
    ctx.lineTo(ctx.canvas.width - 28, y + pulse * 4)
    ctx.stroke()
  }
}

export function renderGame(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  drawFullscreenBackdrop(ctx)

  const viewport = getGameViewport(ctx.canvas.width, ctx.canvas.height)
  ctx.save()
  ctx.translate(viewport.x, viewport.y)
  ctx.scale(viewport.scale, viewport.scale)

  if (state.scene === 'menu') {
    drawMenu(ctx, state)
    ctx.restore()
    return
  }

  if (state.scene === 'finale') {
    drawFinale(ctx, state)
    ctx.restore()
    return
  }

  const cameraOffset = getCameraOffset(state)
  ctx.save()
  ctx.translate(cameraOffset.x, cameraOffset.y)
  drawBackground(ctx, state)
  if (state.stagePhase === 'boss') {
    drawBossTelegraph(ctx, state)
  }
  drawLightningTargets(ctx, state)
  drawBossHazards(ctx, state)
  if (state.stagePhase === 'boss') {
    drawBoss(ctx, state)
    drawEnemyDrones(ctx, state)
  } else {
    drawStageEnemies(ctx, state)
  }
  drawBullets(ctx, state)
  drawWingmanBeams(ctx, state)
  drawPlayer(ctx, state)
  drawPulses(ctx, state)
  drawCombatFeedbackWorld(ctx, state)
  if (state.scene === 'battle' && state.stageIntroMs <= 0) {
    drawHud(ctx, state)
    drawBanner(ctx, state)
  }
  if (state.scene === 'battle' || state.scene === 'question') {
    if (state.stagePhase === 'boss') {
      drawBossDialogue(ctx, state)
    }
  }
  drawStageIntro(ctx, state)
  if (state.scene === 'question') {
    drawQuestionHold(ctx, state)
  }

  if (state.scene === 'stage-clear') {
    drawStageClear(ctx, state)
  }

  if (state.scene === 'game-over') {
    drawGameOver(ctx, state)
  }
  ctx.restore()
  ctx.restore()

  drawRewardToast(ctx, state)

  if (state.impactFlashMs > 0) {
    const alpha = Math.min(0.26, state.impactFlashMs / 900)
    ctx.fillStyle = withAlpha(state.impactFlashColor, alpha)
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  }

  if ((state.scene === 'battle' || state.scene === 'question') && state.player.hp <= 1) {
    const pulse = 0.5 + (Math.sin(state.clockMs / 160) + 1) * 0.18
    const vignette = ctx.createRadialGradient(
      ctx.canvas.width / 2,
      ctx.canvas.height * 0.62,
      220,
      ctx.canvas.width / 2,
      ctx.canvas.height * 0.62,
      ctx.canvas.width * 0.74,
    )
    vignette.addColorStop(0, 'rgba(116,16,18,0)')
    vignette.addColorStop(0.72, `rgba(116,16,18,${0.08 + pulse * 0.04})`)
    vignette.addColorStop(1, `rgba(162, 34, 29, ${0.24 + pulse * 0.08})`)
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)

    ctx.fillStyle = `rgba(255, 107, 91, ${0.08 + pulse * 0.05})`
    ctx.fillRect(0, 0, 48, ctx.canvas.height)
    ctx.fillRect(ctx.canvas.width - 48, 0, 48, ctx.canvas.height)
  }

  if (state.scene === 'battle' && state.redeployMs > 0) {
    const redeployAlpha = Math.min(0.12, state.redeployMs / 1100)
    ctx.fillStyle = `rgba(97,243,255,${0.02 + redeployAlpha})`
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.strokeStyle = `rgba(97,243,255,${0.06 + redeployAlpha})`
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, ctx.canvas.width - 20, ctx.canvas.height - 20)
  }

  if (state.scene === 'battle' && state.player.overdriveMs > 0) {
    drawOverdriveOverlay(ctx, state)
  }
}
