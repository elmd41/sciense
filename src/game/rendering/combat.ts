import { GAME_HEIGHT, GAME_WIDTH, OVERDRIVE_DURATION_MS, STAGE_QUESTION_COUNT } from '../config'
import { getActiveStage, getNextQuestionThresholdPercent, type GameRuntime } from '../runtime'
import {
  getBossThreatLabel,
  getForgeBlockedLaneXs,
  getTitanBlockedLaneXs,
  isBossEnraged,
} from '../bossPatterns'
import { DISPLAY_FONT, UI_FONT, withAlpha } from './shared'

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
) {
  ctx.fillStyle = withAlpha(color, alpha * 0.18)
  ctx.beginPath()
  ctx.roundRect(x - width / 2, topY, width, bottomY - topY, 14)
  ctx.fill()

  ctx.strokeStyle = withAlpha(color, alpha + 0.08)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x, topY)
  ctx.lineTo(x, bottomY)
  ctx.stroke()
}

function drawInterceptorBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const noseLift = Math.sin(state.clockMs / 640) * 5
  const thrusterPulse = 0.72 + (Math.sin(state.clockMs / 180) + 1) * 0.14

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 980) * 0.05)

  drawHullShadow(ctx, 108, 26, 146)
  drawEngineGlow(ctx, -58, 116, 38, 24, '#61f3ff', thrusterPulse)
  drawEngineGlow(ctx, 58, 116, 38, 24, '#61f3ff', thrusterPulse)
  drawThrusterTrail(ctx, -58, 110, 18, 62, '#61f3ff', -8)
  drawThrusterTrail(ctx, 58, 110, 18, 62, '#61f3ff', 8)

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#d8eef7' : '#111c28'
  ctx.beginPath()
  ctx.moveTo(0, -138 + noseLift)
  ctx.lineTo(28, -104)
  ctx.lineTo(92, -34)
  ctx.lineTo(148, 6)
  ctx.lineTo(102, 34)
  ctx.lineTo(126, 90)
  ctx.lineTo(44, 72)
  ctx.lineTo(22, 132)
  ctx.lineTo(0, 116)
  ctx.lineTo(-22, 132)
  ctx.lineTo(-44, 72)
  ctx.lineTo(-126, 90)
  ctx.lineTo(-102, 34)
  ctx.lineTo(-148, 6)
  ctx.lineTo(-92, -34)
  ctx.lineTo(-28, -104)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#20394e'
  ctx.beginPath()
  ctx.moveTo(0, -94)
  ctx.lineTo(20, -42)
  ctx.lineTo(16, 18)
  ctx.lineTo(0, 32)
  ctx.lineTo(-16, 18)
  ctx.lineTo(-20, -42)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.ellipse(0, -26, 18, 32, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#89f4ff'
  ctx.beginPath()
  ctx.roundRect(-6, -148, 12, 34, 6)
  ctx.fill()

  ctx.fillStyle = '#162a38'
  ctx.beginPath()
  ctx.roundRect(-12, 40, 24, 46, 10)
  ctx.fill()

  ctx.fillStyle = 'rgba(97,243,255,0.3)'
  ctx.beginPath()
  ctx.roundRect(-8, 48, 16, 9, 4)
  ctx.roundRect(-8, 62, 16, 9, 4)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, -108)
  ctx.lineTo(0, 104)
  ctx.moveTo(-84, -20)
  ctx.lineTo(-18, 44)
  ctx.moveTo(84, -20)
  ctx.lineTo(18, 44)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#172a39'
    ctx.beginPath()
    ctx.moveTo(side * 70, -12)
    ctx.lineTo(side * 136, 8)
    ctx.lineTo(side * 112, 58)
    ctx.lineTo(side * 54, 48)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = 'rgba(97,243,255,0.26)'
    ctx.beginPath()
    ctx.roundRect(side * 52 - 12, 36, 24, 54, 10)
    ctx.fill()

    ctx.fillStyle = 'rgba(97,243,255,0.2)'
    ctx.beginPath()
    ctx.moveTo(side * 82, 12)
    ctx.lineTo(side * 126, 22)
    ctx.lineTo(side * 98, 46)
    ctx.lineTo(side * 62, 36)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = isBossEnraged(state) ? '#ffc16b' : '#8af4ff'
    ctx.beginPath()
    ctx.moveTo(side * 54, 98)
    ctx.lineTo(side * 40, 142)
    ctx.lineTo(side * 18, 96)
    ctx.closePath()
    ctx.fill()
  })

  ctx.restore()
}

function drawBomberBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const wingPulse = isBossEnraged(state) ? Math.sin(state.clockMs / 180) * 10 : 0
  const thrusterPulse = 0.76 + (Math.sin(state.clockMs / 210) + 1) * 0.12

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1100) * 0.05)

  drawHullShadow(ctx, 124, 30, 150)
  drawEngineGlow(ctx, -102, 94, 44, 26, '#ffc16b', thrusterPulse)
  drawEngineGlow(ctx, 102, 94, 44, 26, '#ffc16b', thrusterPulse)
  drawThrusterTrail(ctx, -102, 90, 20, 72, '#ffc16b', -10)
  drawThrusterTrail(ctx, 102, 90, 20, 72, '#ffc16b', 10)

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#f6ead2' : '#151d28'
  ctx.beginPath()
  ctx.moveTo(0, -124)
  ctx.lineTo(64, -88)
  ctx.lineTo(152, -18)
  ctx.lineTo(128, 24 + wingPulse)
  ctx.lineTo(164, 86)
  ctx.lineTo(80, 74)
  ctx.lineTo(52, 132)
  ctx.lineTo(0, 94)
  ctx.lineTo(-52, 132)
  ctx.lineTo(-80, 74)
  ctx.lineTo(-164, 86)
  ctx.lineTo(-128, 24 + wingPulse)
  ctx.lineTo(-152, -18)
  ctx.lineTo(-64, -88)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,193,107,0.94)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#27313a'
  ctx.beginPath()
  ctx.roundRect(-38, -68, 76, 146, 24)
  ctx.fill()

  ctx.fillStyle = '#ffc16b'
  ctx.beginPath()
  ctx.ellipse(0, -14, 26, 24, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#2a3945'
  ctx.beginPath()
  ctx.roundRect(-18, -122, 36, 46, 12)
  ctx.fill()

  ctx.fillStyle = 'rgba(255,193,107,0.34)'
  ctx.beginPath()
  ctx.roundRect(-10, -108, 20, 10, 5)
  ctx.roundRect(-10, 2, 20, 12, 5)
  ctx.roundRect(-10, 24, 20, 12, 5)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,193,107,0.32)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-116, 10)
  ctx.lineTo(116, 10)
  ctx.moveTo(-94, 42)
  ctx.lineTo(94, 42)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#202b35'
    ctx.beginPath()
    ctx.roundRect(side * 102 - 26, -18, 52, 104, 18)
    ctx.fill()

    ctx.fillStyle = 'rgba(255,193,107,0.2)'
    ctx.beginPath()
    ctx.roundRect(side * 88 - 10, 6, 20, 58, 10)
    ctx.fill()

    ctx.fillStyle = '#25313b'
    ctx.beginPath()
    ctx.moveTo(side * 84, -24)
    ctx.lineTo(side * 146, -6)
    ctx.lineTo(side * 128, 24)
    ctx.lineTo(side * 72, 10)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = isBossEnraged(state) ? '#ff8f6a' : '#ffd27d'
    ctx.beginPath()
    ctx.moveTo(side * 100, 84)
    ctx.lineTo(side * 84, 134)
    ctx.lineTo(side * 56, 80)
    ctx.closePath()
    ctx.fill()
  })

  ctx.fillStyle = '#ffb861'
  ctx.beginPath()
  ctx.roundRect(-12, -112, 24, 42, 10)
  ctx.fill()

  ctx.restore()
}

function drawTitanCarrierBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const pulse = Math.sin(state.clockMs / 420) * 0.18
  const thrusterPulse = 0.72 + (Math.sin(state.clockMs / 160) + 1) * 0.14

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1280) * 0.035)

  drawHullShadow(ctx, 146, 34, 162)
  ;[-84, -28, 28, 84].forEach((offset) => {
    drawEngineGlow(ctx, offset, 118, 28, 22, '#9bfec9', thrusterPulse)
    drawThrusterTrail(ctx, offset, 112, 12, 78, '#9bfec9', offset * 0.06)
  })

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#dcf7e8' : '#101924'
  ctx.beginPath()
  ctx.moveTo(0, -138)
  ctx.lineTo(52, -92)
  ctx.lineTo(164, -26)
  ctx.lineTo(130, 10)
  ctx.lineTo(174, 72)
  ctx.lineTo(96, 60)
  ctx.lineTo(48, 140)
  ctx.lineTo(0, 104)
  ctx.lineTo(-48, 140)
  ctx.lineTo(-96, 60)
  ctx.lineTo(-174, 72)
  ctx.lineTo(-130, 10)
  ctx.lineTo(-164, -26)
  ctx.lineTo(-52, -92)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(155,254,201,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#1a2a36'
  ctx.beginPath()
  ctx.moveTo(0, -96)
  ctx.lineTo(34, -18)
  ctx.lineTo(26, 28)
  ctx.lineTo(0, 52)
  ctx.lineTo(-26, 28)
  ctx.lineTo(-34, -18)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#9bfec9'
  ctx.beginPath()
  ctx.ellipse(0, -6, 34 + pulse * 14, 26, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#213544'
  ctx.beginPath()
  ctx.roundRect(-24, -126, 48, 34, 12)
  ctx.fill()

  ctx.fillStyle = 'rgba(155,254,201,0.3)'
  ctx.beginPath()
  ctx.roundRect(-16, -118, 32, 10, 5)
  ctx.roundRect(-16, 10, 32, 10, 5)
  ctx.roundRect(-16, 28, 32, 10, 5)
  ctx.fill()

  ctx.strokeStyle = 'rgba(155,254,201,0.28)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-124, 6)
  ctx.lineTo(124, 6)
  ctx.moveTo(-112, 42)
  ctx.lineTo(112, 42)
  ctx.moveTo(0, -94)
  ctx.lineTo(0, 104)
  ctx.stroke()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#162734'
    ctx.beginPath()
    ctx.roundRect(side * 84 - 20, 2, 40, 92, 14)
    ctx.fill()

    ctx.fillStyle = 'rgba(155,254,201,0.22)'
    ctx.beginPath()
    ctx.roundRect(side * 84 - 12, 16, 24, 56, 10)
    ctx.fill()

    ctx.fillStyle = '#1d313d'
    ctx.beginPath()
    ctx.moveTo(side * 100, -10)
    ctx.lineTo(side * 160, 8)
    ctx.lineTo(side * 140, 38)
    ctx.lineTo(side * 86, 20)
    ctx.closePath()
    ctx.fill()
  })

  if (isBossEnraged(state)) {
    ctx.strokeStyle = 'rgba(155,254,201,0.82)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-150, -12)
    ctx.lineTo(150, -12)
    ctx.moveTo(-118, 48)
    ctx.lineTo(118, 48)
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

  if (isBossEnraged(state)) {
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

  if (state.questionIndex < STAGE_QUESTION_COUNT) {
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

  const progress = 1 - state.boss.telegraphMs / Math.max(1, state.boss.telegraphTotalMs)
  const alpha = 0.14 + progress * 0.34
  const playerX = state.player.x
  const playerY = state.player.y
  const bossX = state.boss.x
  const bossY = state.boss.y

  if (state.boss.telegraphKind === 'sentinel-lock') {
    const lockX = state.boss.telegraphTargetX ?? playerX
    const lockY = state.boss.telegraphTargetY ?? (playerY - 16)
    ctx.strokeStyle = `rgba(97, 243, 255, ${alpha})`
    ctx.lineWidth = 3 + progress * 2
    ;(isBossEnraged(state) ? [-96, -36, 0, 36, 96] : [-64, 0, 64]).forEach((offset) => {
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
    return
  }

  if (state.boss.telegraphKind === 'sentinel-scissors') {
    ctx.strokeStyle = `rgba(97, 243, 255, ${alpha + 0.04})`
    ctx.lineWidth = 3 + progress * 2
    ;[-1, 1].forEach((side) => {
      ;[-220, -80, 60].forEach((offset) => {
        ctx.beginPath()
        ctx.moveTo(bossX + side * 96, bossY + 10)
        ctx.lineTo(bossX - side * offset, playerY - 24)
        ctx.stroke()
      })
    })
    return
  }

  if (state.boss.telegraphKind === 'sentinel-drop') {
    ;[-112, 112, ...(isBossEnraged(state) ? [-56, 0, 56] : [])].forEach((offset) => {
      drawWarningColumn(ctx, bossX + offset, 34, bossY + 24, GAME_HEIGHT - 86, '#61f3ff', alpha)
    })
    return
  }

  if (state.boss.telegraphKind === 'forge-fan') {
    ctx.fillStyle = `rgba(255, 193, 107, ${alpha * 0.72})`
    ctx.beginPath()
    ctx.moveTo(bossX, bossY + 18)
    ctx.lineTo(bossX - 320, bossY + 340)
    ctx.lineTo(bossX + 320, bossY + 340)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = `rgba(255, 193, 107, ${alpha + 0.08})`
    ctx.lineWidth = 3
    ;[-78, 78].forEach((offset) => {
      ctx.beginPath()
      ctx.moveTo(bossX + offset, bossY + 12)
      ctx.lineTo(bossX + offset * 1.3, bossY + 300)
      ctx.stroke()
    })
    return
  }

  if (state.boss.telegraphKind === 'forge-columns') {
    getForgeBlockedLaneXs(state).forEach((laneX) => {
      drawWarningColumn(ctx, laneX, 58, bossY + 28, GAME_HEIGHT - 88, '#ffc16b', alpha)
    })
    return
  }

  if (state.boss.telegraphKind === 'forge-barrage') {
    ctx.fillStyle = `rgba(255, 193, 107, ${alpha * 0.18})`
    ctx.beginPath()
    ctx.moveTo(bossX - 110, bossY + 8)
    ctx.lineTo(bossX - 360, bossY + 318)
    ctx.lineTo(bossX + 30, bossY + 318)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bossX + 110, bossY + 8)
    ctx.lineTo(bossX + 360, bossY + 318)
    ctx.lineTo(bossX - 30, bossY + 318)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = `rgba(255, 193, 107, ${alpha + 0.08})`
    ctx.lineWidth = 3
    ;[-1, 1].forEach((side) => {
      ctx.beginPath()
      ctx.moveTo(bossX + side * 108, bossY + 8)
      ctx.lineTo(bossX + side * 320, bossY + 300)
      ctx.stroke()
    })
    return
  }

  if (state.boss.telegraphKind === 'titan-grid') {
    getTitanBlockedLaneXs(state).forEach((laneX) => {
      drawWarningColumn(ctx, laneX, 46, bossY - 12, GAME_HEIGHT - 82, '#9bfec9', alpha)
    })
    return
  }

  if (state.boss.telegraphKind === 'titan-pincer') {
    ctx.strokeStyle = `rgba(155, 254, 201, ${alpha + 0.04})`
    ctx.lineWidth = 4
    ;[-1, 1].forEach((side) => {
      ;[-64, 0, 64].forEach((offset) => {
        ctx.beginPath()
        ctx.moveTo(bossX + side * 118, bossY + 6)
        ctx.lineTo(playerX + side * offset * 0.4, playerY - 16)
        ctx.stroke()
      })
    })
    ;[-36, 36].forEach((offset) => {
      drawWarningColumn(ctx, bossX + offset, 26, bossY + 10, GAME_HEIGHT - 96, '#9bfec9', alpha)
    })
    return
  }

  if (state.boss.telegraphKind === 'titan-array') {
    ;[-150, 0, 150, ...(isBossEnraged(state) ? [-280, 280] : [])].forEach((offset) => {
      drawWarningColumn(ctx, bossX + offset, offset === 0 ? 42 : 32, bossY - 4, GAME_HEIGHT - 90, '#9bfec9', alpha)
    })
  }
}

export function drawBossHazards(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'battle' || state.bossHazards.length === 0) {
    return
  }

  state.bossHazards.forEach((hazard) => {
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

    if (hazard.kind === 'column') {
      const height = hazard.height ?? 0
      const scanOffset = ((state.clockMs / 220) % 1) * Math.max(64, height * 0.4)
      ctx.fillStyle = withAlpha(hazard.color, 0.18 + life * 0.1)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width / 2, hazard.y, hazard.width, height, 18)
      ctx.fill()

      ctx.strokeStyle = withAlpha(hazard.color, 0.54 + pulse * 0.14)
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(hazard.x, hazard.y)
      ctx.lineTo(hazard.x, hazard.y + height)
      ctx.stroke()

      ctx.fillStyle = withAlpha('#fff7e6', 0.16 + pulse * 0.08)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.22, hazard.y, hazard.width * 0.44, height, 12)
      ctx.fill()

      ctx.fillStyle = withAlpha('#fff7e6', 0.18 + pulse * 0.08)
      ctx.beginPath()
      ctx.roundRect(hazard.x - hazard.width * 0.42, hazard.y + scanOffset, hazard.width * 0.84, 12, 6)
      ctx.fill()

      drawHazardBeacon(hazard.x, hazard.y, Math.max(20, hazard.width * 0.72), 0.42 + life * 0.24)
      drawHazardBeacon(hazard.x, hazard.y + height, Math.max(28, hazard.width * 0.92), 0.28 + pulse * 0.18)
      return
    }

    const x2 = hazard.x2 ?? hazard.x
    const y2 = hazard.y2 ?? hazard.y
    const beamTravel = ((state.clockMs / 180) % 1)
    const nodeX = hazard.x + (x2 - hazard.x) * beamTravel
    const nodeY = hazard.y + (y2 - hazard.y) * beamTravel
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
  })
}

function drawPlayerGhost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  weaponLevel: number,
  alpha: number,
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.moveTo(x, y - 40)
  ctx.lineTo(x + 30, y + 20)
  ctx.lineTo(x, y + 12)
  ctx.lineTo(x - 30, y + 20)
  ctx.closePath()
  ctx.fill()

  if (weaponLevel >= 2) {
    ctx.fillStyle = 'rgba(97,243,255,0.72)'
    ctx.beginPath()
    ctx.roundRect(x - 44, y - 4, 14, 34, 7)
    ctx.roundRect(x + 30, y - 4, 14, 34, 7)
    ctx.fill()
  }

  if (weaponLevel >= 3) {
    ctx.fillStyle = 'rgba(255,193,107,0.7)'
    ctx.beginPath()
    ctx.moveTo(x - 50, y + 8)
    ctx.lineTo(x - 84, y + 28)
    ctx.lineTo(x - 36, y + 24)
    ctx.closePath()
    ctx.moveTo(x + 50, y + 8)
    ctx.lineTo(x + 84, y + 28)
    ctx.lineTo(x + 36, y + 24)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}

export function drawPlayer(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const { x, y, r } = state.player
  const overdriveBoost = Math.min(1, state.player.overdriveMs / OVERDRIVE_DURATION_MS)
  const glow = ctx.createRadialGradient(x, y, 16, x, y, r + 42)
  glow.addColorStop(0, `rgba(97,243,255,${0.42 + overdriveBoost * 0.12})`)
  glow.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, r + 42 + overdriveBoost * 10, 0, Math.PI * 2)
  ctx.fill()

  if (state.player.overdriveMs > 0) {
    ;[-1, 1].forEach((side) => {
      drawPlayerGhost(ctx, x + side * 18, y + 8, state.player.weaponLevel, 0.12 + overdriveBoost * 0.06)
    })
  }

  ctx.fillStyle = state.player.hitFlashMs > 0 ? '#fff0d3' : '#9cfbff'
  ctx.beginPath()
  ctx.moveTo(x, y - 40)
  ctx.lineTo(x + 30, y + 20)
  ctx.lineTo(x, y + 12)
  ctx.lineTo(x - 30, y + 20)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#163549'
  ctx.beginPath()
  ctx.arc(x, y - 8, 12, 0, Math.PI * 2)
  ctx.fill()

  if (state.player.weaponLevel >= 2) {
    ctx.fillStyle = 'rgba(97,243,255,0.88)'
    ctx.beginPath()
    ctx.roundRect(x - 44, y - 4, 14, 34, 7)
    ctx.roundRect(x + 30, y - 4, 14, 34, 7)
    ctx.fill()
  }

  if (state.player.weaponLevel >= 3) {
    ctx.fillStyle = 'rgba(255,193,107,0.92)'
    ctx.beginPath()
    ctx.moveTo(x - 50, y + 8)
    ctx.lineTo(x - 84, y + 28)
    ctx.lineTo(x - 36, y + 24)
    ctx.closePath()
    ctx.moveTo(x + 50, y + 8)
    ctx.lineTo(x + 84, y + 28)
    ctx.lineTo(x + 36, y + 24)
    ctx.closePath()
    ctx.fill()
  }

  if (state.player.weaponLevel >= 4) {
    ctx.strokeStyle = 'rgba(255,193,107,0.95)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x, y - 44)
    ctx.lineTo(x, y - 84)
    ctx.stroke()
  }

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
}
export function drawBullets(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.bullets.forEach((bullet) => {
    const bossBulletColor =
      state.stageIndex === 0 ? '#7ce8ff' : state.stageIndex === 1 ? '#ffc16b' : '#9bfec9'
    if (bullet.owner === 'player') {
      ctx.fillStyle = bullet.damage >= 7 ? '#ffc16b' : '#61f3ff'
      ctx.beginPath()
      ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(97,243,255,0.34)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.5)
      ctx.lineTo(bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02)
      ctx.stroke()
      return
    }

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

export function drawPulses(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.pulses.forEach((pulse) => {
    ctx.strokeStyle = withAlpha(pulse.color, pulse.alpha)
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2)
    ctx.stroke()
  })
}

function getComboGrade(combo: number) {
  if (combo >= 7) {
    return '超载'
  }
  if (combo >= 5) {
    return '压制'
  }
  if (combo >= 3) {
    return '追击'
  }
  if (combo >= 1) {
    return '起势'
  }
  return '待命'
}

export function drawHud(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const stage = getActiveStage(state)
  const overdriveProgress = Math.min(1, state.player.overdriveMs / OVERDRIVE_DURATION_MS)
  const comboGrade = getComboGrade(state.session.combo)
  const gateDisplayIndex = Math.min(state.questionIndex + 1, STAGE_QUESTION_COUNT)
  const questionProgress = `${gateDisplayIndex}/${STAGE_QUESTION_COUNT}`
  const nextThresholdPercent = getNextQuestionThresholdPercent(state)
  const knowledgeWindowText =
    state.questionIndex >= STAGE_QUESTION_COUNT
      ? '终结窗口'
      : state.questionPaused
        ? state.questionReason === 'revive'
          ? '复飞问答'
          : '知识门开启'
        : state.questionTriggerPending
          ? '知识门待接入'
          : nextThresholdPercent === null
            ? '终局压制'
            : `下次门限 ${nextThresholdPercent}%`
  const objectiveText =
    state.stageIntroMs > 0
      ? '部署'
      : state.redeployMs > 0
        ? '重整'
        : state.questionTriggerPending
          ? '准备答题'
          : '长按移动'
  const bossHealthPercent = Math.round((state.boss.hp / state.boss.maxHp) * 100)
  const pendingRewardText =
    state.pendingRewardType === 'weapon'
      ? '奖励 火力'
      : state.pendingRewardType === 'shield'
        ? '奖励 护盾'
        : state.pendingRewardType === 'overdrive'
          ? '奖励 过载'
          : '奖励 待定'

  ctx.fillStyle = 'rgba(6, 16, 28, 0.84)'
  ctx.beginPath()
  ctx.roundRect(36, 28, 292, 96, 22)
  ctx.fill()

  ctx.fillStyle = 'rgba(6, 16, 28, 0.88)'
  ctx.beginPath()
  ctx.roundRect(470, 28, 660, 96, 22)
  ctx.fill()

  ctx.fillStyle = 'rgba(6, 16, 28, 0.84)'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 366, 28, 330, 96, 22)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 15px ${DISPLAY_FONT}`
  ctx.fillText(state.aiMode === 'live' ? '实时智控' : '离线保底', 60, 56)
  ctx.fillText(`知识门 ${questionProgress}`, 60, 78)
  ctx.fillStyle = '#f5fbff'
  ctx.font = `800 24px ${UI_FONT}`
  ctx.fillText(`阶段 ${state.stageIndex + 1}/3`, 60, 108)
  ctx.fillText(`得分 ${state.score}`, 174, 108)

  ctx.fillStyle = '#f7fdff'
  ctx.font = `800 22px ${UI_FONT}`
  ctx.fillText(stage.bossName, 494, 58)
  ctx.fillStyle = state.boss.telegraphMs > 0 ? withAlpha(stage.accent, 0.94) : 'rgba(232,253,255,0.78)'
  ctx.font = `700 16px ${UI_FONT}`
  ctx.fillText(`威胁 ${getBossThreatLabel(state)}`, 494, 84)
  ctx.fillText(knowledgeWindowText, 494, 108)

  ctx.fillStyle = 'rgba(10, 22, 34, 0.92)'
  ctx.beginPath()
  ctx.roundRect(786, 42, 322, 16, 8)
  ctx.fill()
  ctx.fillStyle = '#ffba6e'
  ctx.beginPath()
  ctx.roundRect(786, 42, 322 * (state.boss.hp / state.boss.maxHp), 16, 8)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,245,223,0.92)'
  ctx.font = `700 15px ${UI_FONT}`
  ctx.fillText(`Boss ${bossHealthPercent}%`, 786, 82)
  ctx.fillText(`状态 ${objectiveText}`, 786, 104)
  if (state.pendingRewardType) {
    ctx.fillStyle = withAlpha(stage.accent, 0.18)
    ctx.beginPath()
    ctx.roundRect(986, 72, 122, 24, 12)
    ctx.fill()
    ctx.fillStyle = withAlpha(stage.accent, 0.96)
    ctx.font = `700 14px ${DISPLAY_FONT}`
    ctx.fillText(pendingRewardText, 998, 89)
  }

  ctx.fillStyle = '#ffc16b'
  ctx.font = `700 18px ${UI_FONT}`
  ctx.fillText('生命', GAME_WIDTH - 336, 56)
  for (let index = 0; index < state.player.maxHp; index += 1) {
    ctx.fillStyle = index < state.player.hp ? '#ffc16b' : 'rgba(255,193,107,0.18)'
    ctx.beginPath()
    ctx.roundRect(GAME_WIDTH - 276 + index * 30, 40, 20, 20, 8)
    ctx.fill()
  }

  ctx.fillStyle = '#ffc16b'
  ctx.font = `700 18px ${UI_FONT}`
  ctx.fillText(`火力 ${['MK-I', 'MK-II', 'MK-III', 'MK-IV'][state.player.weaponLevel - 1] ?? 'MK-I'}`, GAME_WIDTH - 336, 88)
  ctx.fillStyle = 'rgba(232,253,255,0.8)'
  ctx.font = `700 15px ${UI_FONT}`
  ctx.fillText(`连击 ${state.session.combo} · ${comboGrade}`, GAME_WIDTH - 336, 108)

  ctx.fillStyle = 'rgba(255,193,107,0.16)'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 148, 82, 92, 10, 5)
  ctx.fill()
  ctx.fillStyle = '#ffc16b'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 148, 82, 92 * overdriveProgress, 10, 5)
  ctx.fill()

  if (state.player.overdriveMs > 0) {
    ctx.fillStyle = '#fff5df'
    ctx.font = `700 13px ${DISPLAY_FONT}`
    ctx.fillText(`过载 ${Math.ceil(state.player.overdriveMs / 1000)}s`, GAME_WIDTH - 148, 106)
  }

  const showBattleMessage =
    state.hudMessage.ttlMs > 0 &&
    state.scene === 'battle' &&
    !state.hudMessage.text.includes('题库') &&
    !state.hudMessage.text.includes('后台')

  if (showBattleMessage) {
    ctx.fillStyle = 'rgba(8, 18, 31, 0.72)'
    ctx.beginPath()
    ctx.roundRect(430, GAME_HEIGHT - 76, 740, 38, 16)
    ctx.fill()
    ctx.fillStyle = '#dff7ff'
    ctx.font = `700 18px ${UI_FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(state.hudMessage.text, GAME_WIDTH / 2, GAME_HEIGHT - 50, 690)
    ctx.textAlign = 'left'
  }
}

