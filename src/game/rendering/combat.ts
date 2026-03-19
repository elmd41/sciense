import { GAME_HEIGHT, GAME_WIDTH, OVERDRIVE_DURATION_MS, STAGE_QUESTION_COUNT } from '../config'
import { getWingmanWorldSlots } from '../playerCombat'
import { PLAYER_MIN_Y } from '../config'
import {
  getHudHighlightProgress,
  getInterpolatedHighlightValue,
} from '../battleFeedback'
import {
  getEffectiveProjectileCount,
  getEffectiveWingmanCount,
} from '../playerBuild'
import {
  getActiveStage,
  getAiStatusLabel,
  getNextQuestionDelayRemainingMs,
  getNextQuestionGateType,
  getNextQuestionThresholdPercent,
  type GameRuntime,
} from '../runtime'
import {
  getBossThreatLabel,
} from '../bossPatterns'
import { isBossDesperate, isBossPhaseBreaking } from '../bossPhase'
import { DISPLAY_FONT, UI_FONT, withAlpha } from './shared'

function hasBossOvercharge(state: GameRuntime) {
  return isBossDesperate(state) || isBossPhaseBreaking(state)
}

function drawEngineGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  color: string,
  intensity = 1,
) {
  const glow = ctx.createRadialGradient(x, y, 6, x, y, Math.max(radiusX, radiusY) * 1.4)
  glow.addColorStop(0, withAlpha(color, 0.64 * intensity))
  glow.addColorStop(0.5, withAlpha(color, 0.24 * intensity))
  glow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawHullShadow(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  offsetY: number,
) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'
  ctx.beginPath()
  ctx.ellipse(0, offsetY, width, height, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawThrusterTrail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  length: number,
  color: string,
  sway = 0,
) {
  const gradient = ctx.createLinearGradient(x, y, x + sway, y + length)
  gradient.addColorStop(0, withAlpha(color, 0.64))
  gradient.addColorStop(0.55, withAlpha(color, 0.2))
  gradient.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.moveTo(x - width, y)
  ctx.quadraticCurveTo(x - width * 0.4 + sway, y + length * 0.44, x, y + length)
  ctx.quadraticCurveTo(x + width * 0.4 + sway, y + length * 0.44, x + width, y)
  ctx.closePath()
  ctx.fill()
}

function drawWarningColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  topY: number,
  bottomY: number,
  color: string,
  alpha: number,
  progress = 1,
) {
  const height = bottomY - topY
  const glow = ctx.createLinearGradient(x, topY, x, bottomY)
  glow.addColorStop(0, withAlpha(color, alpha * 0.28))
  glow.addColorStop(0.4, withAlpha(color, alpha * 0.18))
  glow.addColorStop(1, withAlpha(color, alpha * 0.06))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.roundRect(x - width / 2, topY, width, bottomY - topY, 14)
  ctx.fill()

  ctx.fillStyle = withAlpha('#fff7e6', alpha * 0.1 + progress * 0.04)
  ctx.beginPath()
  ctx.roundRect(x - width * 0.22, topY + height * 0.1, width * 0.44, height * 0.8, 12)
  ctx.fill()

  ctx.strokeStyle = withAlpha(color, alpha + 0.12)
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(x, topY)
  ctx.lineTo(x, bottomY)
  ctx.stroke()

  ctx.strokeStyle = withAlpha('#fff7e6', alpha * 0.5 + progress * 0.12)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x - width * 0.26, topY + height * 0.18)
  ctx.lineTo(x + width * 0.26, topY + height * 0.18)
  ctx.moveTo(x - width * 0.26, topY + height * 0.58)
  ctx.lineTo(x + width * 0.26, topY + height * 0.58)
  ctx.stroke()

  const capRadius = Math.max(18, width * (0.55 + progress * 0.18))
  const topGlow = ctx.createRadialGradient(x, topY, 4, x, topY, capRadius)
  topGlow.addColorStop(0, withAlpha('#fff7e6', alpha * 0.5 + progress * 0.18))
  topGlow.addColorStop(0.5, withAlpha(color, alpha * 0.32 + progress * 0.08))
  topGlow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = topGlow
  ctx.beginPath()
  ctx.arc(x, topY, capRadius, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(color, alpha * 0.52 + progress * 0.16)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, bottomY, width * 0.76, 10 + progress * 5, 0, 0, Math.PI * 2)
  ctx.stroke()
}

function drawWarningRow(
  ctx: CanvasRenderingContext2D,
  leftX: number,
  rightX: number,
  y: number,
  height: number,
  color: string,
  alpha: number,
  progress = 1,
) {
  const width = rightX - leftX
  const glow = ctx.createLinearGradient(leftX, y, rightX, y)
  glow.addColorStop(0, withAlpha(color, alpha * 0.1))
  glow.addColorStop(0.5, withAlpha(color, alpha * 0.24))
  glow.addColorStop(1, withAlpha(color, alpha * 0.1))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.roundRect(leftX, y - height / 2, width, height, 18)
  ctx.fill()

  ctx.fillStyle = withAlpha('#fff7e6', alpha * 0.08 + progress * 0.04)
  ctx.beginPath()
  ctx.roundRect(leftX + width * 0.08, y - height * 0.18, width * 0.84, height * 0.36, 8)
  ctx.fill()

  ctx.strokeStyle = withAlpha(color, alpha + 0.12)
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(leftX, y)
  ctx.lineTo(rightX, y)
  ctx.stroke()

  ctx.strokeStyle = withAlpha('#fff7e6', alpha * 0.46 + progress * 0.12)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(leftX + width * 0.12, y - height * 0.22)
  ctx.lineTo(leftX + width * 0.12, y + height * 0.22)
  ctx.moveTo(leftX + width * 0.48, y - height * 0.22)
  ctx.lineTo(leftX + width * 0.48, y + height * 0.22)
  ctx.moveTo(leftX + width * 0.84, y - height * 0.22)
  ctx.lineTo(leftX + width * 0.84, y + height * 0.22)
  ctx.stroke()
}

function drawChargeEmitter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  progress: number,
  radius = 42,
) {
  const glow = ctx.createRadialGradient(x, y, 8, x, y, radius * 1.5)
  glow.addColorStop(0, withAlpha('#fff7e6', 0.22 + progress * 0.18))
  glow.addColorStop(0.38, withAlpha(color, 0.18 + progress * 0.18))
  glow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2)
  ctx.fill()

  ;[0.66, 1, 1.34].forEach((scale, index) => {
    ctx.strokeStyle = withAlpha(color, 0.18 + progress * 0.18 - index * 0.04)
    ctx.lineWidth = index === 1 ? 3 : 2
    ctx.beginPath()
    ctx.arc(x, y, radius * scale + progress * 10, 0, Math.PI * 2)
    ctx.stroke()
  })
}

function drawTargetReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  progress: number,
  radius = 26,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(progress * Math.PI * 1.2)
  ctx.strokeStyle = withAlpha(color, 0.5 + progress * 0.28)
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, radius * 1.44, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-radius * 1.7, 0)
  ctx.lineTo(-radius * 0.66, 0)
  ctx.moveTo(radius * 0.66, 0)
  ctx.lineTo(radius * 1.7, 0)
  ctx.moveTo(0, -radius * 1.7)
  ctx.lineTo(0, -radius * 0.66)
  ctx.moveTo(0, radius * 0.66)
  ctx.lineTo(0, radius * 1.7)
  ctx.stroke()
  ctx.restore()
}

function drawLightningCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  progress: number,
  alpha = 1,
) {
  const glow = ctx.createRadialGradient(x, y, 12, x, y, 86)
  glow.addColorStop(0, withAlpha('#f4fff9', 0.16 * alpha + progress * 0.14))
  glow.addColorStop(0.42, withAlpha(color, 0.2 * alpha + progress * 0.16))
  glow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, 86, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = withAlpha('#dfffe9', 0.22 * alpha + progress * 0.12)
  ;[-44, -18, 12, 40].forEach((offset, index) => {
    ctx.beginPath()
    ctx.ellipse(x + offset, y + (index % 2 === 0 ? 6 : -8), 26, 17, 0, 0, Math.PI * 2)
    ctx.fill()
  })

  ctx.strokeStyle = withAlpha('#f4fff9', 0.24 * alpha + progress * 0.18)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y + 4, 34 + progress * 10, Math.PI * 0.2, Math.PI * 0.8)
  ctx.stroke()
}

function drawStormZonePreview(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  alpha: number,
  progress: number,
) {
  const left = x - width / 2
  const top = y - height / 2
  const radius = 20
  const fill = ctx.createLinearGradient(left, top, left, top + height)
  fill.addColorStop(0, withAlpha(color, alpha * 0.16 + progress * 0.08))
  fill.addColorStop(1, withAlpha(color, alpha * 0.08))
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, radius)
  ctx.fill()

  ctx.strokeStyle = withAlpha(color, alpha * 0.44 + progress * 0.18)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, radius)
  ctx.stroke()

  ctx.strokeStyle = withAlpha('#f4fff9', alpha * 0.18 + progress * 0.14)
  ctx.lineWidth = 2
  ;[0.2, 0.46, 0.72].forEach((offset) => {
    const yLine = top + height * offset
    ctx.beginPath()
    ctx.moveTo(left + 18, yLine)
    ctx.lineTo(left + width - 18, yLine)
    ctx.stroke()
  })

  ctx.strokeStyle = withAlpha(color, alpha * 0.2 + progress * 0.12)
  ctx.lineWidth = 2
  ;[0.18, 0.5, 0.82].forEach((offset) => {
    const xLine = left + width * offset
    ctx.beginPath()
    ctx.moveTo(xLine, top + 14)
    ctx.lineTo(xLine, top + height - 14)
    ctx.stroke()
  })
}

function drawStormZoneImpact(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  alpha: number,
) {
  const left = x - width / 2
  const top = y - height / 2
  const radius = 20
  const glow = ctx.createRadialGradient(x, y, 16, x, y, Math.max(width, height) * 0.72)
  glow.addColorStop(0, withAlpha('#f4fff9', alpha * 0.2))
  glow.addColorStop(0.42, withAlpha(color, alpha * 0.2))
  glow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.roundRect(left - 10, top - 10, width + 20, height + 20, radius + 8)
  ctx.fill()

  ctx.strokeStyle = withAlpha('#f4fff9', alpha * 0.42)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, radius)
  ctx.stroke()
}

function drawEnemyDroneCraft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string,
  hitFlashMs = 0,
  alpha = 1,
  scale = 1,
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.scale(scale, scale)

  drawEngineGlow(ctx, 0, 10, 14, 10, accent, 0.84)
  drawThrusterTrail(ctx, 0, 8, 5, 24, accent, 0)

  ctx.fillStyle = hitFlashMs > 0 ? '#effff5' : '#122531'
  ctx.beginPath()
  ctx.moveTo(0, -22)
  ctx.lineTo(18, -2)
  ctx.lineTo(14, 18)
  ctx.lineTo(0, 10)
  ctx.lineTo(-14, 18)
  ctx.lineTo(-18, -2)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.86)
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.fillStyle = '#eafff1'
  ctx.beginPath()
  ctx.ellipse(0, -4, 5, 7, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.34)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-10, 2)
  ctx.lineTo(10, 2)
  ctx.moveTo(0, 4)
  ctx.lineTo(0, 16)
  ctx.stroke()
  ctx.restore()
}

function drawInterceptorBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const noseLift = Math.sin(state.clockMs / 640) * 5
  const wingFlex = Math.sin(state.clockMs / 280) * 6
  const thrusterPulse = 0.72 + (Math.sin(state.clockMs / 180) + 1) * 0.14

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 980) * 0.05)

  drawHullShadow(ctx, 118, 24, 150)
  drawEngineGlow(ctx, -70, 114, 34, 22, '#61f3ff', thrusterPulse)
  drawEngineGlow(ctx, 70, 114, 34, 22, '#61f3ff', thrusterPulse)
  drawThrusterTrail(ctx, -70, 108, 16, 74, '#61f3ff', -12)
  drawThrusterTrail(ctx, 70, 108, 16, 74, '#61f3ff', 12)

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#d8eef7' : '#111c28'
  ctx.beginPath()
  ctx.moveTo(0, -156 + noseLift)
  ctx.lineTo(18, -134)
  ctx.lineTo(48, -108)
  ctx.lineTo(132, -42)
  ctx.lineTo(178, -4)
  ctx.lineTo(116, 10 + wingFlex)
  ctx.lineTo(90, 48)
  ctx.lineTo(72, 82)
  ctx.lineTo(44, 72)
  ctx.lineTo(20, 134)
  ctx.lineTo(0, 116)
  ctx.lineTo(-20, 134)
  ctx.lineTo(-44, 72)
  ctx.lineTo(-72, 82)
  ctx.lineTo(-90, 48)
  ctx.lineTo(-116, 10 + wingFlex)
  ctx.lineTo(-178, -4)
  ctx.lineTo(-132, -42)
  ctx.lineTo(-48, -108)
  ctx.lineTo(-18, -134)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#1c3345'
  ctx.beginPath()
  ctx.moveTo(0, -116)
  ctx.lineTo(16, -74)
  ctx.lineTo(20, 18)
  ctx.lineTo(0, 42)
  ctx.lineTo(-20, 18)
  ctx.lineTo(-16, -74)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.ellipse(0, -20, 14, 40, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#89f4ff'
  ctx.beginPath()
  ctx.moveTo(0, -166)
  ctx.lineTo(8, -138)
  ctx.lineTo(0, -126)
  ctx.lineTo(-8, -138)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#162a38'
  ctx.beginPath()
  ctx.roundRect(-12, 46, 24, 54, 10)
  ctx.fill()

  ctx.fillStyle = 'rgba(97,243,255,0.3)'
  ctx.beginPath()
  ctx.roundRect(-7, 56, 14, 10, 4)
  ctx.roundRect(-7, 72, 14, 10, 4)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, -126)
  ctx.lineTo(0, 104)
  ctx.moveTo(-96, -18)
  ctx.lineTo(-16, 50)
  ctx.moveTo(96, -18)
  ctx.lineTo(16, 50)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#172a39'
    ctx.beginPath()
    ctx.moveTo(side * 76, -28)
    ctx.lineTo(side * 154, 4)
    ctx.lineTo(side * 118, 56)
    ctx.lineTo(side * 62, 44)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = 'rgba(97,243,255,0.26)'
    ctx.beginPath()
    ctx.roundRect(side * 64 - 14, 26, 28, 70, 12)
    ctx.fill()

    ctx.fillStyle = 'rgba(97,243,255,0.2)'
    ctx.beginPath()
    ctx.moveTo(side * 92, 0)
    ctx.lineTo(side * 146, 18)
    ctx.lineTo(side * 116, 40)
    ctx.lineTo(side * 70, 26)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#223b4f'
    ctx.beginPath()
    ctx.moveTo(side * 124, -40)
    ctx.lineTo(side * 168, -12)
    ctx.lineTo(side * 148, 2)
    ctx.lineTo(side * 110, -18)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = hasBossOvercharge(state) ? '#ffc16b' : '#8af4ff'
    ctx.beginPath()
    ctx.moveTo(side * 56, 96)
    ctx.lineTo(side * 40, 146)
    ctx.lineTo(side * 14, 92)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(side * 20, 88)
    ctx.lineTo(side * 8, 126)
    ctx.lineTo(side * 2, 80)
    ctx.closePath()
    ctx.fill()
  })

  ctx.restore()
}

function drawBomberBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const wingPulse = hasBossOvercharge(state) ? Math.sin(state.clockMs / 180) * 10 : Math.sin(state.clockMs / 420) * 4
  const thrusterPulse = 0.76 + (Math.sin(state.clockMs / 210) + 1) * 0.12

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1100) * 0.05)

  drawHullShadow(ctx, 134, 34, 156)
  ;[-116, -54, 54, 116].forEach((offset) => {
    drawEngineGlow(ctx, offset, 106, 30, 22, '#ffc16b', thrusterPulse)
    drawThrusterTrail(ctx, offset, 100, 14, 72, '#ffc16b', offset * 0.04)
  })

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#f6ead2' : '#151d28'
  ctx.beginPath()
  ctx.moveTo(0, -142)
  ctx.lineTo(76, -102)
  ctx.lineTo(166, -22)
  ctx.lineTo(152, 22 + wingPulse)
  ctx.lineTo(184, 90)
  ctx.lineTo(108, 82)
  ctx.lineTo(64, 146)
  ctx.lineTo(0, 112)
  ctx.lineTo(-64, 146)
  ctx.lineTo(-108, 82)
  ctx.lineTo(-184, 90)
  ctx.lineTo(-152, 22 + wingPulse)
  ctx.lineTo(-166, -22)
  ctx.lineTo(-76, -102)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,193,107,0.94)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#25313b'
  ctx.beginPath()
  ctx.roundRect(-44, -82, 88, 188, 28)
  ctx.fill()

  ctx.fillStyle = '#ffc16b'
  ctx.beginPath()
  ctx.ellipse(0, -28, 30, 30, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#2a3945'
  ctx.beginPath()
  ctx.roundRect(-22, -136, 44, 50, 12)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,193,107,0.34)'
  ctx.beginPath()
  ctx.roundRect(-12, -118, 24, 10, 5)
  ctx.roundRect(-16, -4, 32, 12, 6)
  ctx.roundRect(-16, 20, 32, 12, 6)
  ctx.roundRect(-16, 44, 32, 12, 6)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,193,107,0.32)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-132, 4)
  ctx.lineTo(132, 4)
  ctx.moveTo(-118, 38)
  ctx.lineTo(118, 38)
  ctx.moveTo(0, -92)
  ctx.lineTo(0, 104)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#202b35'
    ctx.beginPath()
    ctx.roundRect(side * 114 - 28, -20, 56, 114, 18)
    ctx.fill()

    ctx.fillStyle = 'rgba(255,193,107,0.2)'
    ctx.beginPath()
    ctx.roundRect(side * 98 - 10, -2, 20, 64, 10)
    ctx.fill()

    ctx.fillStyle = '#25313b'
    ctx.beginPath()
    ctx.moveTo(side * 94, -30)
    ctx.lineTo(side * 164, -4)
    ctx.lineTo(side * 146, 28)
    ctx.lineTo(side * 80, 8)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#2f3d48'
    ctx.beginPath()
    ctx.roundRect(side * 94 - 22, 82 + wingPulse, 44, 28, 12)
    ctx.fill()

    ctx.fillStyle = hasBossOvercharge(state) ? '#ff8f6a' : '#ffd27d'
    ctx.beginPath()
    ctx.moveTo(side * 116, 92)
    ctx.lineTo(side * 100, 146)
    ctx.lineTo(side * 74, 90)
    ctx.closePath()
    ctx.fill()
  })

  ctx.fillStyle = '#ffb861'
  ctx.beginPath()
  ctx.roundRect(-14, -124, 28, 46, 10)
  ctx.fill()

  ctx.restore()
}

function drawTitanCarrierBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const pulse = Math.sin(state.clockMs / 420) * 0.18
  const thrusterPulse = 0.72 + (Math.sin(state.clockMs / 160) + 1) * 0.14

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1280) * 0.035)

  drawHullShadow(ctx, 150, 38, 166)
  ;[-102, -34, 34, 102].forEach((offset) => {
    drawEngineGlow(ctx, offset, 126, 24, 20, '#9bfec9', thrusterPulse)
    drawThrusterTrail(ctx, offset, 118, 10, 86, '#9bfec9', offset * 0.05)
  })

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#dcf7e8' : '#101924'
  ctx.beginPath()
  ctx.moveTo(0, -154)
  ctx.lineTo(62, -106)
  ctx.lineTo(186, -14)
  ctx.lineTo(150, 24)
  ctx.lineTo(184, 90)
  ctx.lineTo(94, 68)
  ctx.lineTo(50, 154)
  ctx.lineTo(0, 120)
  ctx.lineTo(-50, 154)
  ctx.lineTo(-94, 68)
  ctx.lineTo(-184, 90)
  ctx.lineTo(-150, 24)
  ctx.lineTo(-186, -14)
  ctx.lineTo(-62, -106)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(155,254,201,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#172935'
  ctx.beginPath()
  ctx.moveTo(0, -108)
  ctx.lineTo(38, -28)
  ctx.lineTo(32, 34)
  ctx.lineTo(0, 62)
  ctx.lineTo(-32, 34)
  ctx.lineTo(-38, -28)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#9bfec9'
  ctx.beginPath()
  ctx.ellipse(0, -8, 38 + pulse * 14, 30, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#213544'
  ctx.beginPath()
  ctx.roundRect(-26, -142, 52, 34, 12)
  ctx.fill()

  ctx.fillStyle = 'rgba(155,254,201,0.3)'
  ctx.beginPath()
  ctx.roundRect(-18, -130, 36, 10, 5)
  ctx.roundRect(-18, 14, 36, 10, 5)
  ctx.roundRect(-18, 34, 36, 10, 5)
  ctx.fill()

  ctx.strokeStyle = 'rgba(155,254,201,0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-136, 8)
  ctx.lineTo(136, 8)
  ctx.moveTo(-118, 44)
  ctx.lineTo(118, 44)
  ctx.moveTo(0, -118)
  ctx.lineTo(0, 112)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#162734'
    ctx.beginPath()
    ctx.roundRect(side * 90 - 22, -2, 44, 104, 16)
    ctx.fill()

    ctx.fillStyle = 'rgba(155,254,201,0.22)'
    ctx.beginPath()
    ctx.roundRect(side * 90 - 12, 18, 24, 60, 10)
    ctx.fill()

    ctx.fillStyle = '#1d313d'
    ctx.beginPath()
    ctx.moveTo(side * 112, -16)
    ctx.lineTo(side * 176, 14)
    ctx.lineTo(side * 146, 42)
    ctx.lineTo(side * 92, 16)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#203645'
    ctx.beginPath()
    ctx.moveTo(side * 90, 108)
    ctx.lineTo(side * 124, 138)
    ctx.lineTo(side * 70, 132)
    ctx.closePath()
    ctx.fill()
  })

  ctx.strokeStyle = 'rgba(155,254,201,0.36)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, -154)
  ctx.lineTo(70, -100)
  ctx.lineTo(146, -8)
  ctx.lineTo(116, 46)
  ctx.lineTo(0, 120)
  ctx.lineTo(-116, 46)
  ctx.lineTo(-146, -8)
  ctx.lineTo(-70, -100)
  ctx.closePath()
  ctx.stroke()

  if (hasBossOvercharge(state)) {
    ctx.strokeStyle = 'rgba(155,254,201,0.82)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-158, -8)
    ctx.lineTo(158, -8)
    ctx.moveTo(-124, 54)
    ctx.lineTo(124, 54)
    ctx.stroke()
  }

  ctx.restore()
}

export function drawBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const stage = getActiveStage(state)
  const { x, y, r } = state.boss
  const hoverOffset = Math.sin(state.clockMs / 520 + state.stageIndex) * 8

  ctx.save()
  ctx.translate(x, y + hoverOffset)

  const halo = ctx.createRadialGradient(0, 0, 24, 0, 0, r + 90)
  halo.addColorStop(0, withAlpha(stage.accent, 0.26))
  halo.addColorStop(0.58, withAlpha(stage.accent, 0.08))
  halo.addColorStop(1, withAlpha(stage.accent, 0))
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.ellipse(0, 8, r + 88, r + 42, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(stage.accent, 0.62)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.ellipse(0, 18, r + 56, r * 0.58, 0, 0, Math.PI * 2)
  ctx.stroke()

  if (hasBossOvercharge(state)) {
    ctx.strokeStyle = 'rgba(255,193,107,0.8)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 22, r + 72, r * 0.76 + Math.sin(state.clockMs / 140) * 6, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (state.boss.telegraphMs > 0 && state.boss.telegraphTotalMs > 0) {
    const charge = 1 - state.boss.telegraphMs / state.boss.telegraphTotalMs
    ctx.strokeStyle = withAlpha(stage.accent, 0.34 + charge * 0.44)
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(0, 18, r + 12 + charge * 34, r * 0.44 + charge * 12, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (state.stageIndex === 0) {
    drawInterceptorBoss(ctx, state)
  } else if (state.stageIndex === 1) {
    drawBomberBoss(ctx, state)
  } else {
    drawTitanCarrierBoss(ctx, state)
  }

  if (state.questionGateIndex < STAGE_QUESTION_COUNT) {
    ctx.strokeStyle = 'rgba(255,193,107,0.72)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 26, r + 86 + Math.sin(state.clockMs / 160) * 4, r * 0.98, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

export function drawBossTelegraph(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale' || state.boss.telegraphMs <= 0) {
    return
  }

  const stage = getActiveStage(state)
  const progress = 1 - state.boss.telegraphMs / Math.max(1, state.boss.telegraphTotalMs)
  const alpha = 0.14 + progress * 0.34
  const playerX = state.player.x
  const playerY = state.player.y
  const bossX = state.boss.x
  const bossY = state.boss.y
  const chargeGlow = ctx.createRadialGradient(bossX, bossY + 14, 28, bossX, bossY + 14, 360)
  chargeGlow.addColorStop(0, withAlpha(stage.accent, 0.08 + progress * 0.12))
  chargeGlow.addColorStop(0.52, withAlpha(stage.accent, 0.04 + progress * 0.06))
  chargeGlow.addColorStop(1, withAlpha(stage.accent, 0))
  ctx.fillStyle = chargeGlow
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  drawChargeEmitter(ctx, bossX, bossY + 14, stage.accent, progress, state.boss.r * 0.42)

  if (state.stageIndex === 1) {
    state.boss.telegraphMarkers.forEach((marker) => {
      if (marker.kind === 'vertical-lock') {
        drawWarningColumn(
          ctx,
          marker.x,
          marker.width,
          marker.y,
          marker.y2 ?? GAME_HEIGHT - 76,
          marker.color,
          alpha,
          progress,
        )
        return
      }

      if (marker.kind === 'horizontal-lock') {
        drawWarningRow(
          ctx,
          marker.x,
          marker.x2 ?? GAME_WIDTH - 96,
          marker.y,
          marker.width,
          marker.color,
          alpha,
          progress,
        )
        return
      }

      if (marker.kind === 'sweep') {
        const trailColor = withAlpha(marker.color, alpha * 0.28)
        ctx.strokeStyle = trailColor
        ctx.lineWidth = marker.width + 18
        ctx.beginPath()
        ctx.moveTo(marker.x, marker.y)
        ctx.lineTo(marker.x2 ?? marker.x, marker.y2 ?? marker.y)
        ctx.stroke()

        ctx.strokeStyle = withAlpha('#fff7e6', alpha * 0.44 + progress * 0.12)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(marker.x, marker.y)
        ctx.lineTo(marker.x2 ?? marker.x, marker.y2 ?? marker.y)
        ctx.stroke()

        const arrowX = marker.orientation === 'vertical' ? marker.x : (marker.x + (marker.x2 ?? marker.x)) * 0.5
        const arrowY = marker.orientation === 'horizontal' ? marker.y : (marker.y + (marker.y2 ?? marker.y)) * 0.5
        drawTargetReticle(ctx, arrowX, arrowY, '#fff7e6', progress, 18)
      }
    })
    return
  }

  if (state.stageIndex === 2) {
    const lightningMarkers = state.boss.telegraphMarkers.filter((marker) => marker.kind === 'lightning-target')
    if (lightningMarkers.length > 0) {
      drawLightningCloud(ctx, bossX, bossY - 16, '#9bfec9', progress, 0.92)
      ctx.strokeStyle = withAlpha('#9bfec9', alpha * 0.24 + 0.06)
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(bossX, bossY + 24)
      ctx.lineTo(bossX, PLAYER_MIN_Y - 26)
      ctx.stroke()
    }

    state.boss.telegraphMarkers.forEach((marker) => {
      if (marker.kind === 'drone-slot') {
        drawTargetReticle(ctx, marker.x, marker.y, '#e6fff1', progress, 20)
        drawEnemyDroneCraft(ctx, marker.x, marker.y, marker.color, 0, 0.36 + progress * 0.24, 0.92 + progress * 0.12)
        return
      }

      if (marker.kind === 'lightning-target') {
        drawStormZonePreview(
          ctx,
          marker.x,
          marker.y,
          marker.width,
          marker.height ?? marker.width,
          marker.color,
          alpha * 0.9,
          progress,
        )
      }
    })
    return
  }

  if (state.boss.telegraphKind === 'sentinel-lock') {
    const lockX = state.boss.telegraphTargetX ?? playerX
    const lockY = state.boss.telegraphTargetY ?? (playerY - 16)
    const beamGlow = ctx.createLinearGradient(bossX, bossY + 22, lockX, lockY)
    beamGlow.addColorStop(0, withAlpha('#61f3ff', 0))
    beamGlow.addColorStop(0.28, withAlpha('#61f3ff', alpha * 0.28))
    beamGlow.addColorStop(1, withAlpha('#fff7e6', alpha * 0.08))
    ctx.strokeStyle = beamGlow
    ctx.lineWidth = 26 + progress * 8
    ctx.beginPath()
    ctx.moveTo(bossX, bossY + 24)
    ctx.lineTo(lockX, lockY)
    ctx.stroke()
    ctx.strokeStyle = `rgba(97, 243, 255, ${alpha})`
    ctx.lineWidth = 3 + progress * 2
    ;(isBossDesperate(state) ? [-96, -36, 0, 36, 96] : [-64, 0, 64]).forEach((offset) => {
      ctx.beginPath()
      ctx.moveTo(bossX + offset * 0.35, bossY + 30)
      ctx.lineTo(lockX + offset * 0.2, lockY)
      ctx.stroke()
    })

    ctx.strokeStyle = `rgba(255, 245, 223, ${alpha + 0.08})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(lockX, lockY, 20 + progress * 8, 0, Math.PI * 2)
    ctx.stroke()
    drawTargetReticle(ctx, lockX, lockY, '#fff7e6', progress, 22 + progress * 5)
    return
  }

  if (state.boss.telegraphKind === 'sentinel-scissors') {
    const lowerY = GAME_HEIGHT - 142
    const leftImpactX = Math.max(170, bossX - 196)
    const rightImpactX = Math.min(GAME_WIDTH - 170, bossX + 196)
    ctx.fillStyle = `rgba(97, 243, 255, ${alpha * 0.1})`
    ctx.beginPath()
    ctx.moveTo(bossX - 92, bossY + 12)
    ctx.lineTo(rightImpactX - 34, lowerY - 12)
    ctx.lineTo(rightImpactX + 34, lowerY + 12)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bossX + 92, bossY + 12)
    ctx.lineTo(leftImpactX + 34, lowerY - 12)
    ctx.lineTo(leftImpactX - 34, lowerY + 12)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = `rgba(97, 243, 255, ${alpha + 0.08})`
    ctx.lineWidth = 4 + progress * 2
    ;[
      [bossX - 92, bossY + 12, rightImpactX, lowerY],
      [bossX + 92, bossY + 12, leftImpactX, lowerY],
    ].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    })
    drawTargetReticle(ctx, leftImpactX, lowerY, '#e6fbff', progress, 18)
    drawTargetReticle(ctx, rightImpactX, lowerY, '#e6fbff', progress, 18)
    return
  }

  if (state.boss.telegraphKind === 'sentinel-drop') {
    ;[-112, 112, ...(isBossDesperate(state) ? [-56, 0, 56] : [])].forEach((offset) => {
      drawWarningColumn(ctx, bossX + offset, 34, bossY + 24, GAME_HEIGHT - 86, '#61f3ff', alpha, progress)
    })
    return
  }

}

export function drawBossHazards(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'battle' || state.bossHazards.length === 0) {
    return
  }

  state.bossHazards.forEach((hazard) => {
    if ((hazard.delayMs ?? 0) > 0) {
      return
    }

    const life = Math.max(0, Math.min(1, hazard.ttlMs / Math.max(1, hazard.maxTtlMs)))
    const pulse = 0.65 + (Math.sin(state.clockMs / 80) + 1) * 0.18

    const drawHazardBeacon = (x: number, y: number, radius: number, alpha: number) => {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, radius)
      glow.addColorStop(0, withAlpha('#fff7e6', alpha * 0.46))
      glow.addColorStop(0.5, withAlpha(hazard.color, alpha * 0.36))
      glow.addColorStop(1, withAlpha(hazard.color, 0))
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = withAlpha('#fff7e6', alpha * 0.92)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, radius * 0.52, 0, Math.PI * 2)
      ctx.stroke()
    }

    if (hazard.kind === 'column' && hazard.style === 'lightning') {
      const height = hazard.height ?? 0
      const left = hazard.x - hazard.width / 2
      const top = hazard.y
      const zonePulse = 0.64 + (Math.sin(state.clockMs / 54) + 1) * 0.16
      const stormFill = ctx.createLinearGradient(left, top, left, top + height)
      stormFill.addColorStop(0, withAlpha(hazard.color, 0.18 + life * 0.12))
      stormFill.addColorStop(0.45, withAlpha(hazard.color, 0.32 + zonePulse * 0.16))
      stormFill.addColorStop(1, withAlpha(hazard.color, 0.16 + life * 0.08))
      ctx.fillStyle = stormFill
      ctx.beginPath()
      ctx.roundRect(left, top, hazard.width, height, 22)
      ctx.fill()

      ctx.strokeStyle = withAlpha(hazard.color, 0.72 + zonePulse * 0.12)
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.roundRect(left, top, hazard.width, height, 22)
      ctx.stroke()

      ctx.strokeStyle = withAlpha('#f4fff9', 0.26 + zonePulse * 0.12)
      ctx.lineWidth = 2
      ;[0.18, 0.44, 0.7].forEach((offset) => {
        const yLine = top + height * offset
        ctx.beginPath()
        ctx.moveTo(left + 14, yLine)
        ctx.lineTo(left + hazard.width - 14, yLine)
        ctx.stroke()
      })

      ;[0.16, 0.5, 0.84].forEach((offset) => {
        const boltX = left + hazard.width * offset
        ctx.strokeStyle = withAlpha('#f4fff9', 0.52 + zonePulse * 0.16)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(boltX, top + 12)
        ctx.lineTo(boltX + Math.sin(state.clockMs / 40 + offset * 8) * 10, top + height * 0.34)
        ctx.lineTo(boltX - Math.sin(state.clockMs / 34 + offset * 10) * 12, top + height * 0.66)
        ctx.lineTo(boltX + Math.sin(state.clockMs / 28 + offset * 12) * 8, top + height - 12)
        ctx.stroke()
      })

      drawHazardBeacon(hazard.x, top, Math.max(24, hazard.width * 0.4), 0.34 + life * 0.18)
      drawHazardBeacon(hazard.x, top + height, Math.max(26, hazard.width * 0.44), 0.28 + zonePulse * 0.18)
      return
    }

    if (hazard.kind === 'column') {
      const height = hazard.height ?? 0
      const scanOffset = ((state.clockMs / 220) % 1) * Math.max(64, height * 0.4)
      const columnGlow = ctx.createLinearGradient(hazard.x, hazard.y, hazard.x, hazard.y + height)
      columnGlow.addColorStop(0, withAlpha(hazard.color, 0.32 + life * 0.12))
      columnGlow.addColorStop(0.45, withAlpha(hazard.color, 0.18 + pulse * 0.12))
      columnGlow.addColorStop(1, withAlpha(hazard.color, 0.08))
      ctx.fillStyle = columnGlow
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.72, hazard.y, hazard.width * 1.44, height, 24)
      ctx.fill()

      ctx.fillStyle = withAlpha(hazard.color, 0.28 + life * 0.12)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width / 2, hazard.y, hazard.width, height, 18)
      ctx.fill()

      ctx.strokeStyle = withAlpha(hazard.color, 0.74 + pulse * 0.12)
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(hazard.x, hazard.y)
      ctx.lineTo(hazard.x, hazard.y + height)
      ctx.stroke()

      ctx.strokeStyle = withAlpha(hazard.color, 0.36 + pulse * 0.1)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(hazard.x - hazard.width * 0.3, hazard.y + 10)
      ctx.lineTo(hazard.x - hazard.width * 0.3, hazard.y + height - 10)
      ctx.moveTo(hazard.x + hazard.width * 0.3, hazard.y + 10)
      ctx.lineTo(hazard.x + hazard.width * 0.3, hazard.y + height - 10)
      ctx.stroke()

      ctx.fillStyle = withAlpha('#fff7e6', 0.16 + pulse * 0.08)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.22, hazard.y, hazard.width * 0.44, height, 12)
      ctx.fill()

      ctx.fillStyle = withAlpha('#fff7e6', 0.24 + pulse * 0.1)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.42, hazard.y + scanOffset, hazard.width * 0.84, 12, 6)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.34, hazard.y + Math.max(18, scanOffset - 84), hazard.width * 0.68, 9, 5)
      ctx.fill()

      ctx.strokeStyle = withAlpha(hazard.color, 0.42 + pulse * 0.16)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(hazard.x, hazard.y + height, hazard.width * 0.82, 12, 0, 0, Math.PI * 2)
      ctx.stroke()

      drawHazardBeacon(hazard.x, hazard.y, Math.max(20, hazard.width * 0.72), 0.42 + life * 0.24)
      drawHazardBeacon(hazard.x, hazard.y + height, Math.max(28, hazard.width * 0.92), 0.28 + pulse * 0.18)
      return
    }

    const x2 = hazard.x2 ?? hazard.x
    const y2 = hazard.y2 ?? hazard.y

    if (hazard.style === 'lightning') {
      const impactRadius = Math.max(24, hazard.width * 0.92)
      const boltPath = [
        { x: hazard.x, y: hazard.y },
        { x: hazard.x + Math.sin(state.clockMs / 44 + 0.6) * 20, y: hazard.y + (y2 - hazard.y) * 0.18 },
        { x: hazard.x + Math.sin(state.clockMs / 38 + 1.4) * 14, y: hazard.y + (y2 - hazard.y) * 0.4 },
        { x: hazard.x + Math.sin(state.clockMs / 34 + 2.1) * 22, y: hazard.y + (y2 - hazard.y) * 0.68 },
        { x: x2, y: y2 },
      ]

      const columnGlow = ctx.createLinearGradient(hazard.x, hazard.y, x2, y2)
      columnGlow.addColorStop(0, withAlpha(hazard.color, 0.1 + life * 0.08))
      columnGlow.addColorStop(0.4, withAlpha(hazard.color, 0.26 + life * 0.16))
      columnGlow.addColorStop(1, withAlpha(hazard.color, 0.12 + life * 0.08))
      ctx.strokeStyle = columnGlow
      ctx.lineWidth = hazard.width + 28
      ctx.beginPath()
      boltPath.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y)
        } else {
          ctx.lineTo(point.x, point.y)
        }
      })
      ctx.stroke()

      ctx.strokeStyle = withAlpha(hazard.color, 0.38 + pulse * 0.18)
      ctx.lineWidth = hazard.width + 8
      ctx.beginPath()
      ctx.moveTo(hazard.x, hazard.y)
      ctx.lineTo(x2, y2)
      ctx.stroke()

      ctx.strokeStyle = withAlpha(hazard.color, 0.8 + pulse * 0.08)
      ctx.lineWidth = Math.max(8, hazard.width * 0.34)
      ctx.beginPath()
      boltPath.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y)
        } else {
          ctx.lineTo(point.x, point.y)
        }
      })
      ctx.stroke()

      ctx.strokeStyle = withAlpha('#f4fff9', 0.72 + pulse * 0.1)
      ctx.lineWidth = 4
      ctx.beginPath()
      boltPath.forEach((point, index) => {
        if (index === 0) {
          ctx.moveTo(point.x, point.y)
        } else {
          ctx.lineTo(point.x, point.y)
        }
      })
      ctx.stroke()

      const impactGlow = ctx.createRadialGradient(x2, y2, 6, x2, y2, impactRadius * 2.2)
      impactGlow.addColorStop(0, withAlpha('#f4fff9', 0.28 + pulse * 0.14))
      impactGlow.addColorStop(0.34, withAlpha(hazard.color, 0.28 + life * 0.22))
      impactGlow.addColorStop(1, withAlpha(hazard.color, 0))
      ctx.fillStyle = impactGlow
      ctx.beginPath()
      ctx.arc(x2, y2, impactRadius * 2.2, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = withAlpha('#f4fff9', 0.26 + pulse * 0.18)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(x2, y2, impactRadius + (1 - life) * 26, 0, Math.PI * 2)
      ctx.stroke()

      drawHazardBeacon(hazard.x, hazard.y, 28, 0.44 + life * 0.16)
      drawHazardBeacon(x2, y2, 42, 0.54 + pulse * 0.14)
      return
    }

    const beamTravel = ((state.clockMs / 180) % 1)
    const nodeX = hazard.x + (x2 - hazard.x) * beamTravel
    const nodeY = hazard.y + (y2 - hazard.y) * beamTravel
    const beamGlow = ctx.createLinearGradient(hazard.x, hazard.y, x2, y2)
    beamGlow.addColorStop(0, withAlpha(hazard.color, 0.16 + life * 0.08))
    beamGlow.addColorStop(0.5, withAlpha(hazard.color, 0.3 + pulse * 0.1))
    beamGlow.addColorStop(1, withAlpha(hazard.color, 0.16 + life * 0.08))
    ctx.strokeStyle = beamGlow
    ctx.lineWidth = hazard.width + 20
    ctx.beginPath()
    ctx.moveTo(hazard.x, hazard.y)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha(hazard.color, 0.24 + life * 0.12)
    ctx.lineWidth = hazard.width + 12
    ctx.beginPath()
    ctx.moveTo(hazard.x, hazard.y)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha(hazard.color, 0.62 + pulse * 0.12)
    ctx.lineWidth = hazard.width
    ctx.beginPath()
    ctx.moveTo(hazard.x, hazard.y)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha('#fff7e6', 0.34 + pulse * 0.12)
    ctx.lineWidth = Math.max(6, hazard.width * 0.3)
    ctx.beginPath()
    ctx.moveTo(hazard.x, hazard.y)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    drawHazardBeacon(hazard.x, hazard.y, Math.max(18, hazard.width * 0.9), 0.36 + life * 0.22)
    drawHazardBeacon(x2, y2, Math.max(16, hazard.width * 0.76), 0.3 + pulse * 0.2)
    drawHazardBeacon(nodeX, nodeY, Math.max(14, hazard.width * 0.62), 0.22 + pulse * 0.12)
    ;[0.18, 0.5, 0.82].forEach((offset) => {
      const scanX = hazard.x + (x2 - hazard.x) * ((beamTravel + offset) % 1)
      const scanY = hazard.y + (y2 - hazard.y) * ((beamTravel + offset) % 1)
      drawHazardBeacon(scanX, scanY, Math.max(10, hazard.width * 0.44), 0.14 + pulse * 0.08)
    })
  })
}

export function drawLightningTargets(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'battle' || state.lightningTargets.length === 0) {
    return
  }

  const activeTargets = state.lightningTargets.filter((target) => !target.struck)
  if (activeTargets.length > 0) {
    const canopyProgress = 0.64 + (Math.sin(state.clockMs / 120) + 1) * 0.16
    drawLightningCloud(ctx, state.boss.x, state.boss.y - 24, '#9bfec9', canopyProgress, 0.96)
    ctx.strokeStyle = withAlpha('#9bfec9', 0.22 + canopyProgress * 0.12)
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(state.boss.x, state.boss.y + 24)
    ctx.lineTo(state.boss.x, PLAYER_MIN_Y - 18)
    ctx.stroke()
  }

  state.lightningTargets.forEach((target) => {
    if (target.struck) {
      const alpha = Math.min(1, target.impactMs / 260)
      drawStormZoneImpact(ctx, target.x, target.y, target.width, target.height, '#9bfec9', alpha)
      return
    }

    const progress = 1 - Math.max(0, target.strikeDelayMs) / Math.max(1, target.maxTtlMs)
    drawStormZonePreview(ctx, target.x, target.y, target.width, target.height, '#9bfec9', 0.82, progress)
  })
}

export function drawEnemyDrones(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale' || state.enemyDrones.length === 0) {
    return
  }

  state.enemyDrones.forEach((drone) => {
    const entranceProgress = drone.entranceMs > 0 ? 1 - drone.entranceMs / 420 : 1
    const alpha = 0.32 + Math.max(0.4, entranceProgress) * 0.68
    drawEnemyDroneCraft(ctx, drone.x, drone.y, '#9bfec9', drone.hitFlashMs, alpha, 0.92 + entranceProgress * 0.08)

    if (drone.fireCooldownMs <= 360 && drone.entranceMs <= 0) {
      drawTargetReticle(ctx, drone.x, drone.y + 4, '#e6fff1', 1 - drone.fireCooldownMs / 360, 14)
    }
  })
}

function drawWingmanCraft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  temporary: boolean,
  clockMs: number,
  entranceProgress = 1,
) {
  const accent = temporary ? '#ffc16b' : '#61f3ff'
  const pulse = 0.76 + (Math.sin(clockMs / 180 + x * 0.012) + 1) * 0.12

  ctx.save()
  ctx.globalAlpha = Math.max(0.2, Math.min(1, entranceProgress))
  ctx.translate(x, y)
  ctx.scale(0.78 + entranceProgress * 0.22, 0.78 + entranceProgress * 0.22)

  drawEngineGlow(ctx, 0, 12, 16, 10, accent, pulse)
  drawThrusterTrail(ctx, 0, 10, 6, 30, accent, temporary ? 3 : 0)

  ctx.fillStyle = temporary ? '#2d2118' : '#152838'
  ctx.beginPath()
  ctx.moveTo(0, -22)
  ctx.lineTo(18, 10)
  ctx.lineTo(0, 4)
  ctx.lineTo(-18, 10)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, temporary ? 0.94 : 0.84)
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.fillStyle = '#eefcff'
  ctx.beginPath()
  ctx.ellipse(0, -3, 5, 8, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.48)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-11, 1)
  ctx.lineTo(11, 1)
  ctx.moveTo(0, 4)
  ctx.lineTo(0, 18)
  ctx.stroke()
  ctx.restore()
}

function drawPlayerGhost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.moveTo(x, y - 42)
  ctx.lineTo(x + 30, y + 18)
  ctx.lineTo(x, y + 14)
  ctx.lineTo(x - 30, y + 18)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(97,243,255,0.52)'
  ctx.beginPath()
  ctx.roundRect(x - 16, y - 8, 32, 38, 12)
  ctx.fill()

  ctx.restore()
}

export function drawPlayer(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const { x, y, r } = state.player
  const overdriveBoost = Math.min(1, state.player.overdriveMs / OVERDRIVE_DURATION_MS)
  const overdriveGrantProgress = getHudHighlightProgress(state.feedback, 'overdrive')
  const wingmanSlots = getWingmanWorldSlots(state)
  const glow = ctx.createRadialGradient(x, y, 16, x, y, r + 42)
  glow.addColorStop(0, `rgba(97,243,255,${0.42 + overdriveBoost * 0.12})`)
  glow.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, r + 42 + overdriveBoost * 10, 0, Math.PI * 2)
  ctx.fill()

  if (state.player.overdriveMs > 0) {
    ;[-1, 1].forEach((side) => {
      drawPlayerGhost(ctx, x + side * 18, y + 8, 0.12 + overdriveBoost * 0.06 + overdriveGrantProgress * 0.1)
    })
  }

  wingmanSlots.forEach((slot) => {
    const entranceProgress = slot.temporary
      ? Math.max(0.32, Math.min(1, 0.32 + overdriveGrantProgress * 1.8))
      : 1
    const drawX = slot.temporary
      ? x + (slot.x - x) * entranceProgress
      : slot.x
    const drawY = slot.temporary
      ? y + (slot.y - y) * entranceProgress
      : slot.y
    drawWingmanCraft(ctx, drawX, drawY, slot.temporary, state.clockMs, entranceProgress)
  })

  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'
  ctx.beginPath()
  ctx.ellipse(x, y + 56, 48, 12, 0, 0, Math.PI * 2)
  ctx.fill()

  drawEngineGlow(ctx, x - 16, y + 34, 18, 12, '#61f3ff', 0.84 + overdriveBoost * 0.2)
  drawEngineGlow(ctx, x + 16, y + 34, 18, 12, '#61f3ff', 0.84 + overdriveBoost * 0.2)
  drawThrusterTrail(ctx, x - 16, y + 30, 8, 42, '#61f3ff', -4)
  drawThrusterTrail(ctx, x + 16, y + 30, 8, 42, '#61f3ff', 4)

  ctx.fillStyle = state.player.hitFlashMs > 0 ? '#fff0d3' : '#9cfbff'
  ctx.beginPath()
  ctx.moveTo(x, y - 48)
  ctx.lineTo(x + 18, y - 18)
  ctx.lineTo(x + 34, y + 20)
  ctx.lineTo(x + 10, y + 14)
  ctx.lineTo(x, y + 30)
  ctx.lineTo(x - 10, y + 14)
  ctx.lineTo(x - 34, y + 20)
  ctx.lineTo(x - 18, y - 18)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.86)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#163549'
  ctx.beginPath()
  ctx.ellipse(x, y - 12, 14, 18, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#eefcff'
  ctx.beginPath()
  ctx.ellipse(x, y - 14, 6, 10, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.44)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y - 38)
  ctx.lineTo(x, y + 20)
  ctx.moveTo(x - 20, y - 2)
  ctx.lineTo(x + 20, y - 2)
  ctx.stroke()

  ctx.strokeStyle = state.player.overdriveMs > 0 ? 'rgba(255,179,104,0.92)' : 'rgba(255,179,104,0.75)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(x - 20, y + 12)
  ctx.lineTo(x - 32, y + 42)
  ctx.moveTo(x + 20, y + 12)
  ctx.lineTo(x + 32, y + 42)
  ctx.stroke()

  if (state.player.invulnerableMs > 0) {
    ctx.strokeStyle = `rgba(97,243,255,${0.18 + Math.min(0.24, state.player.invulnerableMs / 2600)})`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y, r + 18 + Math.sin(state.clockMs / 180) * 4, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (state.player.overdriveMs > 0) {
    ctx.strokeStyle = 'rgba(255,193,107,0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y, r + 12 + Math.sin(state.clockMs / 120) * 6, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (overdriveGrantProgress > 0) {
    ctx.strokeStyle = `rgba(255,193,107,${0.26 + overdriveGrantProgress * 0.3})`
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(x, y, r + 26 + overdriveGrantProgress * 18, 0, Math.PI * 2)
    ctx.stroke()
  }

}
export function drawBullets(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.bullets.forEach((bullet) => {
    const bossBulletColor =
      state.stageIndex === 0 ? '#7ce8ff' : state.stageIndex === 1 ? '#ffc16b' : '#9bfec9'
    if (bullet.owner === 'player') {
      const playerBulletColor = bullet.accent ?? (bullet.damage >= 7 ? '#ffc16b' : '#61f3ff')

      if (bullet.shape === 'laser') {
        const tailLength = 46
        const laserGlow = ctx.createRadialGradient(bullet.x, bullet.y, 2, bullet.x, bullet.y, bullet.r + 18)
        laserGlow.addColorStop(0, withAlpha('#fff7e6', 0.28))
        laserGlow.addColorStop(0.5, withAlpha(playerBulletColor, 0.34))
        laserGlow.addColorStop(1, withAlpha(playerBulletColor, 0))
        ctx.fillStyle = laserGlow
        ctx.beginPath()
        ctx.arc(bullet.x, bullet.y, bullet.r + 18, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = withAlpha(playerBulletColor, 0.82)
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.8)
        ctx.lineTo(bullet.x, bullet.y + tailLength)
        ctx.stroke()

        ctx.strokeStyle = withAlpha('#fff7e6', 0.72)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.2)
        ctx.lineTo(bullet.x, bullet.y + tailLength - 8)
        ctx.stroke()
        return
      }

      ctx.fillStyle = playerBulletColor
      ctx.beginPath()
      ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = withAlpha(playerBulletColor, 0.4)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.4)
      ctx.lineTo(bullet.x - bullet.vx * 0.022, bullet.y - bullet.vy * 0.022)
      ctx.stroke()
      return
    }

    const bulletGlow = ctx.createRadialGradient(bullet.x, bullet.y, 2, bullet.x, bullet.y, bullet.r + 18)
    bulletGlow.addColorStop(0, withAlpha('#fff7e6', 0.28))
    bulletGlow.addColorStop(0.5, withAlpha(bossBulletColor, bullet.damage >= 2 ? 0.32 : 0.22))
    bulletGlow.addColorStop(1, withAlpha(bossBulletColor, 0))
    ctx.fillStyle = bulletGlow
    ctx.beginPath()
    ctx.arc(bullet.x, bullet.y, bullet.r + 18, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(bullet.x, bullet.y)
    ctx.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2)
    ctx.fillStyle = bossBulletColor

    if (bullet.shape === 'saw') {
      ctx.beginPath()
      for (let index = 0; index < 8; index += 1) {
        const angle = (Math.PI * 2 * index) / 8
        const radius = index % 2 === 0 ? bullet.r + 4 : bullet.r - 1
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (index === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      }
      ctx.closePath()
      ctx.fill()
    } else if (bullet.shape === 'ember') {
      ctx.beginPath()
      ctx.moveTo(0, -bullet.r - 4)
      ctx.lineTo(bullet.r * 0.8, bullet.r * 0.1)
      ctx.lineTo(0, bullet.r + 5)
      ctx.lineTo(-bullet.r * 0.8, bullet.r * 0.1)
      ctx.closePath()
      ctx.fill()
    } else if (bullet.shape === 'grid') {
      ctx.beginPath()
      ctx.roundRect(-bullet.r * 0.75, -bullet.r - 2, bullet.r * 1.5, bullet.r * 2.2, 6)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.roundRect(-bullet.r * 0.65, -bullet.r * 1.25, bullet.r * 1.3, bullet.r * 2.5, 8)
      ctx.fill()
    }

    ctx.restore()

    ctx.strokeStyle = withAlpha(bossBulletColor, bullet.damage >= 2 ? 0.54 : 0.28)
    ctx.lineWidth = bullet.damage >= 2 ? 3 : 2
    ctx.beginPath()
    ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.6)
    ctx.lineTo(bullet.x - bullet.vx * 0.024, bullet.y - bullet.vy * 0.024)
    ctx.stroke()

    if (bullet.damage >= 2) {
      ctx.strokeStyle = withAlpha(bossBulletColor, 0.4)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(bullet.x, bullet.y, bullet.r + 7, 0, Math.PI * 2)
      ctx.stroke()
    }
  })
}

export function drawWingmanBeams(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.wingmanBeams.length === 0) {
    return
  }

  state.wingmanBeams.forEach((beam) => {
    const life = beam.ttlMs / Math.max(1, beam.maxTtlMs)
    const glowWidth = beam.temporary ? 18 : 14
    const coreWidth = beam.temporary ? 7 : 5
    const gradient = ctx.createLinearGradient(beam.x1, beam.y1, beam.x2, beam.y2)
    gradient.addColorStop(0, withAlpha(beam.accent, 0.12 + life * 0.24))
    gradient.addColorStop(0.35, withAlpha(beam.accent, 0.42 + life * 0.26))
    gradient.addColorStop(1, withAlpha('#fff7e6', 0.18 + life * 0.22))

    ctx.strokeStyle = gradient
    ctx.lineWidth = glowWidth + life * 8
    ctx.beginPath()
    ctx.moveTo(beam.x1, beam.y1)
    ctx.lineTo(beam.x2, beam.y2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha(beam.accent, 0.72 + life * 0.18)
    ctx.lineWidth = coreWidth
    ctx.beginPath()
    ctx.moveTo(beam.x1, beam.y1)
    ctx.lineTo(beam.x2, beam.y2)
    ctx.stroke()

    ctx.strokeStyle = withAlpha('#fff7e6', 0.64 + life * 0.16)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(beam.x1, beam.y1)
    ctx.lineTo(beam.x2, beam.y2)
    ctx.stroke()

    const impactGlow = ctx.createRadialGradient(beam.x2, beam.y2, 2, beam.x2, beam.y2, 24 + life * 14)
    impactGlow.addColorStop(0, withAlpha('#fff7e6', 0.4 + life * 0.2))
    impactGlow.addColorStop(0.4, withAlpha(beam.accent, 0.34 + life * 0.22))
    impactGlow.addColorStop(1, withAlpha(beam.accent, 0))
    ctx.fillStyle = impactGlow
    ctx.beginPath()
    ctx.arc(beam.x2, beam.y2, 24 + life * 14, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = withAlpha(beam.accent, 0.48 + life * 0.24)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(beam.x2, beam.y2, 12 + life * 8, 0, Math.PI * 2)
    ctx.stroke()
  })
}

export function drawPulses(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.pulses.forEach((pulse) => {
    ctx.strokeStyle = withAlpha(pulse.color, pulse.alpha)
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2)
    ctx.stroke()
  })
}

function drawHudChip(
  ctx: CanvasRenderingContext2D,
  options: {
    x: number
    y: number
    w: number
    h: number
    label: string
    value: string
    detail: string
    accent: string
    progress: number
    fillRatio?: number
  },
) {
  const { x, y, w, h, label, value, detail, accent, progress, fillRatio } = options
  const background = ctx.createLinearGradient(x, y, x, y + h)
  background.addColorStop(0, 'rgba(11, 24, 38, 0.96)')
  background.addColorStop(1, 'rgba(6, 16, 27, 0.96)')
  ctx.fillStyle = background
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 18)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.22 + progress * 0.44)
  ctx.lineWidth = 2
  ctx.stroke()

  if (progress > 0) {
    const glow = ctx.createRadialGradient(x + w * 0.3, y + h * 0.3, 8, x + w * 0.3, y + h * 0.3, w * 0.92)
    glow.addColorStop(0, withAlpha(accent, 0.1 + progress * 0.14))
    glow.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 18)
    ctx.fill()
  }

  ctx.fillStyle = withAlpha(accent, 0.9)
  ctx.font = `800 12px ${DISPLAY_FONT}`
  ctx.fillText(label, x + 14, y + 16)
  ctx.fillStyle = '#f5fbff'
  ctx.font = `900 22px ${UI_FONT}`
  ctx.fillText(value, x + 14, y + 41)
  ctx.fillStyle = 'rgba(225,247,255,0.74)'
  ctx.font = `700 12px ${UI_FONT}`
  ctx.fillText(detail, x + 14, y + h - 10)

  if (fillRatio !== undefined) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath()
    ctx.roundRect(x + 14, y + h - 22, w - 28, 6, 3)
    ctx.fill()

    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(x + 14, y + h - 22, (w - 28) * Math.max(0, Math.min(1, fillRatio)), 6, 3)
    ctx.fill()
  }
}

export function drawHud(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const stage = getActiveStage(state)
  const aiStatusLabel = getAiStatusLabel(state)
  const gateDisplayIndex = Math.min(state.questionGateIndex + 1, STAGE_QUESTION_COUNT)
  const nextGateType = getNextQuestionGateType(state)
  const nextThresholdPercent = getNextQuestionThresholdPercent(state)
  const nextDelayRemainingMs = getNextQuestionDelayRemainingMs(state)
  const effectiveProjectiles = getEffectiveProjectileCount(state.player.build, state.player.overdriveMs)
  const effectiveWingmen = getEffectiveWingmanCount(state.player.build, state.player.overdriveMs)
  const knowledgeWindowText =
    state.questionGateIndex >= STAGE_QUESTION_COUNT
      ? '终结窗口'
      : state.questionPaused
          ? '知识门'
          : state.questionTriggerPending
            ? nextGateType === 'time'
              ? '首题开启'
              : '即将答题'
            : nextGateType === 'time'
              ? `首题 ${Math.ceil((nextDelayRemainingMs ?? 0) / 1000)}s`
            : nextThresholdPercent === null
              ? '终结窗口'
              : `下次 ${nextThresholdPercent}%`
  const bossHealthPercent = Math.round((state.boss.hp / state.boss.maxHp) * 100)
  const bossHighlight = getHudHighlightProgress(state.feedback, 'boss')
  const hpHighlight = getInterpolatedHighlightValue(
    state.feedback,
    'hp',
    state.player.hp,
    state.player.maxHp,
  )
  const projectileHighlight = getInterpolatedHighlightValue(
    state.feedback,
    'projectile',
    effectiveProjectiles,
  )
  const wingmanHighlight = getInterpolatedHighlightValue(
    state.feedback,
    'wingman',
    effectiveWingmen,
  )
  const overdriveHighlight = Math.max(
    getHudHighlightProgress(state.feedback, 'overdrive'),
    state.player.overdriveMs > 0 ? 0.18 : 0,
  )
  const hpPrimary = Math.round(hpHighlight.primary)
  const hpSecondary = Math.round(hpHighlight.secondary ?? state.player.maxHp)
  const projectileDisplay = Math.max(1, Math.round(projectileHighlight.primary))
  const wingmanDisplay = Math.max(0, Math.round(wingmanHighlight.primary))
  const bossBarShake = bossHighlight > 0 ? Math.sin(state.clockMs / 32) * bossHighlight * 3.2 : 0

  ctx.fillStyle = 'rgba(6, 16, 28, 0.82)'
  ctx.beginPath()
  ctx.roundRect(34, 24, 320, 112, 22)
  ctx.fill()

  ctx.fillStyle = 'rgba(6, 16, 28, 0.88)'
  ctx.beginPath()
  ctx.roundRect(408, 24, 764, 112, 22)
  ctx.fill()

  ctx.fillStyle = 'rgba(6, 16, 28, 0.82)'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 356, 24, 322, 112, 22)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 14px ${DISPLAY_FONT}`
  ctx.fillText(aiStatusLabel, 58, 50)
  ctx.fillText(`门 ${gateDisplayIndex}/${STAGE_QUESTION_COUNT}`, 206, 50)
  ctx.fillStyle = '#f5fbff'
  ctx.font = `800 22px ${UI_FONT}`
  ctx.fillText(`阶段 ${state.stageIndex + 1}/3`, 58, 96)
  ctx.fillText(`得分 ${state.score}`, 188, 96)
  ctx.fillStyle = 'rgba(232,253,255,0.78)'
  ctx.font = `700 15px ${UI_FONT}`
  ctx.fillText('拖动闪避 · 自动开火', 58, 120)

  ctx.fillStyle = '#f7fdff'
  ctx.font = `800 21px ${UI_FONT}`
  ctx.fillText(stage.bossName, 432, 50)
  ctx.fillStyle = state.boss.telegraphMs > 0 ? withAlpha(stage.accent, 0.94) : 'rgba(232,253,255,0.78)'
  ctx.font = `700 15px ${UI_FONT}`
  ctx.fillText(`威胁 ${getBossThreatLabel(state)}`, 432, 74)
  ctx.fillText(knowledgeWindowText, 432, 100)

  ctx.fillStyle = 'rgba(10, 22, 34, 0.92)'
  ctx.beginPath()
  ctx.roundRect(746, 42 + bossBarShake, 396, 16, 8)
  ctx.fill()
  if (bossHighlight > 0) {
    ctx.fillStyle = withAlpha('#ffc16b', 0.14 + bossHighlight * 0.14)
    ctx.beginPath()
    ctx.roundRect(736, 32 + bossBarShake, 416, 36, 16)
    ctx.fill()
  }
  ctx.fillStyle = bossHighlight > 0 ? '#ffd088' : '#ffba6e'
  ctx.beginPath()
  ctx.roundRect(746, 42 + bossBarShake, 396 * (state.boss.hp / state.boss.maxHp), 16, 8)
  ctx.fill()
  if (bossHighlight > 0) {
    ctx.strokeStyle = withAlpha('#fff7e6', 0.28 + bossHighlight * 0.2)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(746, 42 + bossBarShake, 396, 16, 8)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(255,245,223,0.92)'
  ctx.font = `700 15px ${UI_FONT}`
  ctx.fillText(`Boss ${bossHealthPercent}%`, 746, 74)
  ctx.fillText(`连击 ${state.session.combo}`, 746, 100)
  ctx.fillText(`答题 ${Math.min(gateDisplayIndex, STAGE_QUESTION_COUNT)}/${STAGE_QUESTION_COUNT}`, 900, 100)

  ctx.fillStyle = 'rgba(6, 16, 28, 0.86)'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 360, 24, 326, 128, 24)
  ctx.fill()

  drawHudChip(ctx, {
    x: GAME_WIDTH - 344,
    y: 38,
    w: 142,
    h: 46,
    label: '生命',
    value: `${hpPrimary}/${Math.max(1, hpSecondary)}`,
    detail: '舰体完整度',
    accent: '#ffc16b',
    progress: getHudHighlightProgress(state.feedback, 'hp'),
    fillRatio: hpPrimary / Math.max(1, hpSecondary),
  })
  drawHudChip(ctx, {
    x: GAME_WIDTH - 192,
    y: 38,
    w: 142,
    h: 46,
    label: '超载',
    value: state.player.overdriveMs > 0 ? `${Math.ceil(state.player.overdriveMs / 1000)}s` : '待机',
    detail: state.player.overdriveMs > 0 ? '火力上线' : '临时爆发',
    accent: '#ffc16b',
    progress: overdriveHighlight,
    fillRatio: state.player.overdriveMs / Math.max(1, OVERDRIVE_DURATION_MS),
  })
  drawHudChip(ctx, {
    x: GAME_WIDTH - 344,
    y: 92,
    w: 142,
    h: 46,
    label: '主炮',
    value: `x${projectileDisplay}`,
    detail: `速射 ${state.player.build.fireRateLevel}/3 · 聚能 ${state.player.build.damageLevel}/3`,
    accent: '#61f3ff',
    progress: getHudHighlightProgress(state.feedback, 'projectile'),
  })
  drawHudChip(ctx, {
    x: GAME_WIDTH - 192,
    y: 92,
    w: 142,
    h: 46,
    label: '伴飞',
    value: `x${wingmanDisplay}`,
    detail: wingmanDisplay > 0 ? '锁定激光' : '未解锁',
    accent: state.player.overdriveMs > 0 ? '#ffc16b' : '#61f3ff',
    progress: Math.max(
      getHudHighlightProgress(state.feedback, 'wingman'),
      state.feedback.wingmanCharges.length > 0 ? 0.3 : 0,
    ),
  })

  const showBattleMessage =
    state.hudMessage.ttlMs > 0 &&
    state.scene === 'battle' &&
    !state.hudMessage.text.includes('题库') &&
    !state.hudMessage.text.includes('后台')

  if (showBattleMessage) {
    ctx.fillStyle = 'rgba(8, 18, 31, 0.76)'
    ctx.beginPath()
    ctx.roundRect(34, GAME_HEIGHT - 86, 470, 44, 18)
    ctx.fill()
    ctx.fillStyle = '#dff7ff'
    ctx.font = `700 18px ${UI_FONT}`
    ctx.fillText(state.hudMessage.text, 58, GAME_HEIGHT - 56, 420)
    ctx.textAlign = 'left'
  }
}
