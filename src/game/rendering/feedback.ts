import type { GameRuntime } from '../runtime'
import { getGameViewport } from '../viewport'
import { DISPLAY_FONT, UI_FONT, drawSurfaceChip, drawSurfacePanel, withAlpha } from './shared'

function drawFloatingLabels(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.feedback.floatingLabels.forEach((label) => {
    const progress = 1 - label.ttlMs / Math.max(1, label.maxTtlMs)
    const alpha = 1 - progress
    const y = label.y - label.rise * progress
    const fontSize = label.emphasis === 'strong' ? 28 : 22

    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    ctx.font = `900 ${fontSize}px ${UI_FONT}`
    ctx.textAlign = 'center'
    ctx.lineWidth = 7
    ctx.strokeStyle = 'rgba(4, 10, 18, 0.7)'
    ctx.strokeText(label.text, label.x, y)
    ctx.fillStyle = label.accent
    ctx.fillText(label.text, label.x, y)
    ctx.restore()
  })
}

function drawBossImpacts(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.feedback.bossImpacts.forEach((impact) => {
    const progress = 1 - impact.ttlMs / Math.max(1, impact.maxTtlMs)
    const alpha = 1 - progress
    const radius = impact.radius * (0.52 + progress * 1.12)
    const glow = ctx.createRadialGradient(impact.x, impact.y, 4, impact.x, impact.y, radius)
    glow.addColorStop(0, withAlpha('#fff7e6', 0.34 * alpha))
    glow.addColorStop(0.4, withAlpha(impact.accent, (impact.strong ? 0.44 : 0.3) * alpha))
    glow.addColorStop(1, withAlpha(impact.accent, 0))
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(impact.x, impact.y, radius, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = withAlpha(impact.accent, (impact.strong ? 0.88 : 0.62) * alpha)
    ctx.lineWidth = impact.strong ? 4 : 3
    ctx.beginPath()
    ctx.arc(impact.x, impact.y, radius * 0.72, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha('#fff7e6', 0.42 * alpha)
    ctx.lineWidth = 2
    for (let index = 0; index < (impact.strong ? 6 : 4); index += 1) {
      const angle = progress * 1.4 + (Math.PI * 2 * index) / (impact.strong ? 6 : 4)
      const innerRadius = radius * 0.3
      const outerRadius = radius * (impact.strong ? 1.08 : 0.9)
      ctx.beginPath()
      ctx.moveTo(
        impact.x + Math.cos(angle) * innerRadius,
        impact.y + Math.sin(angle) * innerRadius,
      )
      ctx.lineTo(
        impact.x + Math.cos(angle) * outerRadius,
        impact.y + Math.sin(angle) * outerRadius,
      )
      ctx.stroke()
    }
  })
}

function drawPlayerBursts(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.feedback.playerBursts.forEach((burst) => {
    const progress = 1 - burst.ttlMs / Math.max(1, burst.maxTtlMs)
    const alpha = 1 - progress
    const radius = burst.radius * (0.5 + progress * 0.82)
    ctx.strokeStyle = withAlpha(burst.accent, 0.42 * alpha)
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(burst.x, burst.y, radius, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha('#fff7e6', 0.22 * alpha)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(burst.x, burst.y, radius * 0.72, 0, Math.PI * 2)
    ctx.stroke()
  })
}

function drawWingmanCharges(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.feedback.wingmanCharges.forEach((charge) => {
    const progress = 1 - charge.ttlMs / Math.max(1, charge.maxTtlMs)
    const pulse = 0.5 + Math.sin(state.clockMs / 80 + progress * Math.PI * 3) * 0.5
    const alpha = 0.3 + progress * 0.44 + pulse * 0.12
    const lineGlow = ctx.createLinearGradient(charge.x, charge.y, charge.targetX, charge.targetY)
    lineGlow.addColorStop(0, withAlpha(charge.accent, 0))
    lineGlow.addColorStop(0.25, withAlpha(charge.accent, alpha * 0.54))
    lineGlow.addColorStop(1, withAlpha('#fff7e6', alpha * 0.26))
    ctx.strokeStyle = lineGlow
    ctx.lineWidth = charge.temporary ? 8 : 6
    ctx.beginPath()
    ctx.moveTo(charge.x, charge.y - 18)
    ctx.lineTo(charge.targetX, charge.targetY)
    ctx.stroke()

    ctx.strokeStyle = withAlpha(charge.accent, alpha)
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(charge.targetX, charge.targetY, 16 + progress * 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(charge.targetX - 24, charge.targetY)
    ctx.lineTo(charge.targetX - 8, charge.targetY)
    ctx.moveTo(charge.targetX + 8, charge.targetY)
    ctx.lineTo(charge.targetX + 24, charge.targetY)
    ctx.moveTo(charge.targetX, charge.targetY - 24)
    ctx.lineTo(charge.targetX, charge.targetY - 8)
    ctx.moveTo(charge.targetX, charge.targetY + 8)
    ctx.lineTo(charge.targetX, charge.targetY + 24)
    ctx.stroke()

    const chargeRadius = (charge.temporary ? 28 : 24) + progress * 22
    const glow = ctx.createRadialGradient(charge.x, charge.y - 18, 6, charge.x, charge.y - 18, chargeRadius)
    glow.addColorStop(0, withAlpha('#fff7e6', 0.24 + progress * 0.22))
    glow.addColorStop(0.5, withAlpha(charge.accent, 0.26 + progress * 0.24))
    glow.addColorStop(1, withAlpha(charge.accent, 0))
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(charge.x, charge.y - 18, chargeRadius, 0, Math.PI * 2)
    ctx.fill()
  })
}

export function drawCombatFeedbackWorld(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (
    state.feedback.floatingLabels.length === 0 &&
    state.feedback.bossImpacts.length === 0 &&
    state.feedback.playerBursts.length === 0 &&
    state.feedback.wingmanCharges.length === 0
  ) {
    return
  }

  drawBossImpacts(ctx, state)
  drawPlayerBursts(ctx, state)
  drawWingmanCharges(ctx, state)
  drawFloatingLabels(ctx, state)
}

export function drawRewardToast(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const toast = state.feedback.rewardToast
  if (!toast) {
    return
  }

  const life = toast.ttlMs / Math.max(1, toast.maxTtlMs)
  const entrance = Math.min(1, (1 - life) * 2.4)
  const exit = Math.min(1, Math.max(0, (0.24 - life) / 0.24))
  const alpha = Math.max(0, Math.min(1, 1 - exit))
  const viewport = getGameViewport(ctx.canvas.width, ctx.canvas.height)
  const width = 488
  const height = 108
  const x = viewport.x + viewport.width / 2 - width / 2
  const y = viewport.y + 28 + (1 - entrance) * 18

  ctx.save()
  ctx.globalAlpha = alpha
  drawSurfacePanel(ctx, {
    x,
    y,
    w: width,
    h: height,
    accent: toast.accent,
    radius: 28,
    alpha: 0.96,
  })
  drawSurfaceChip(ctx, {
    x: x + 24,
    y: y + 18,
    w: 120,
    h: 28,
    accent: toast.accent,
    text: '强化接入',
    fillAlpha: 0.14,
  })

  const progressWidth = width - 48
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.beginPath()
  ctx.roundRect(x + 24, y + height - 18, progressWidth, 6, 3)
  ctx.fill()

  ctx.fillStyle = toast.accent
  ctx.beginPath()
  ctx.roundRect(x + 24, y + height - 18, progressWidth * life, 6, 3)
  ctx.fill()

  ctx.fillStyle = '#f8fdff'
  ctx.font = `900 30px ${UI_FONT}`
  ctx.textAlign = 'left'
  ctx.fillText(toast.title, x + 24, y + 74)

  ctx.fillStyle = withAlpha('#dff8ff', 0.82)
  ctx.font = `700 16px ${DISPLAY_FONT}`
  ctx.fillText(toast.subtitle, x + 24, y + 94)
  ctx.restore()
}
