import { GAME_HEIGHT, GAME_WIDTH } from '../config'
import type { GameRuntime } from '../runtime'

export const UI_FONT = '"Noto Sans SC", sans-serif'
export const DISPLAY_FONT = 'Orbitron, "Noto Sans SC", sans-serif'

interface SurfacePanelSpec {
  x: number
  y: number
  w: number
  h: number
  accent: string
  radius?: number
  alpha?: number
}

interface SurfaceChipSpec {
  x: number
  y: number
  w: number
  h: number
  accent: string
  text: string
  fillAlpha?: number
}

interface ActionButtonSpec {
  x: number
  y: number
  w: number
  h: number
  radius?: number
  fill: string
  stroke: string
  glow?: string
  title: string
  subtitle?: string
  titleColor?: string
  subtitleColor?: string
}

export function withAlpha(color: string, alpha: number) {
  if (!color.startsWith('#') || color.length !== 7) {
    return color
  }

  const r = Number.parseInt(color.slice(1, 3), 16)
  const g = Number.parseInt(color.slice(3, 5), 16)
  const b = Number.parseInt(color.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function drawSurfacePanel(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    w,
    h,
    accent,
    radius = 30,
    alpha = 1,
  }: SurfacePanelSpec,
) {
  ctx.save()
  ctx.globalAlpha = alpha

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)'
  ctx.beginPath()
  ctx.roundRect(x + 10, y + 14, w, h, radius)
  ctx.fill()

  const fill = ctx.createLinearGradient(x, y, x, y + h)
  fill.addColorStop(0, 'rgba(8, 19, 31, 0.96)')
  fill.addColorStop(1, 'rgba(9, 28, 43, 0.92)')
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()

  const edgeGlow = ctx.createRadialGradient(x + w * 0.16, y + h * 0.14, 8, x + w * 0.16, y + h * 0.14, w * 0.52)
  edgeGlow.addColorStop(0, withAlpha(accent, 0.14))
  edgeGlow.addColorStop(1, withAlpha(accent, 0))
  ctx.fillStyle = edgeGlow
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.88)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(x + 10, y + 10, w - 20, h - 20, Math.max(18, radius - 10))
  ctx.stroke()

  ctx.restore()
}

export function drawSurfaceChip(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    w,
    h,
    accent,
    text,
    fillAlpha = 0.16,
  }: SurfaceChipSpec,
) {
  ctx.save()
  ctx.fillStyle = withAlpha(accent, fillAlpha)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.58)
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = accent
  ctx.font = `900 16px ${DISPLAY_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + w / 2, y + h / 2 + 1)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.restore()
}

export function drawFullscreenBackdrop(ctx: CanvasRenderingContext2D) {
  const width = ctx.canvas.width
  const height = ctx.canvas.height
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, '#03101a')
  gradient.addColorStop(0.46, '#05101b')
  gradient.addColorStop(1, '#02060b')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  const cyanGlow = ctx.createRadialGradient(width * 0.22, height * 0.18, 20, width * 0.22, height * 0.18, width * 0.34)
  cyanGlow.addColorStop(0, 'rgba(97,243,255,0.12)')
  cyanGlow.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = cyanGlow
  ctx.fillRect(0, 0, width, height)

  const amberGlow = ctx.createRadialGradient(width * 0.76, height * 0.1, 24, width * 0.76, height * 0.1, width * 0.3)
  amberGlow.addColorStop(0, 'rgba(255,193,107,0.08)')
  amberGlow.addColorStop(1, 'rgba(255,193,107,0)')
  ctx.fillStyle = amberGlow
  ctx.fillRect(0, 0, width, height)
}

export function drawActionButton(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    w,
    h,
    radius = 30,
    fill,
    stroke,
    glow,
    title,
    subtitle,
    titleColor = '#f7fdff',
    subtitleColor = '#d7edf6',
  }: ActionButtonSpec,
) {
  ctx.save()
  drawSurfacePanel(ctx, {
    x,
    y,
    w,
    h,
    radius,
    accent: stroke.startsWith('#') ? stroke : '#61f3ff',
  })

  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x + 10, y + 10, w - 20, h - 20, Math.max(18, radius - 10))
  ctx.fill()

  if (glow) {
    ctx.strokeStyle = glow
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x - 10, y - 10, w + 20, h + 20, radius + 8)
    ctx.stroke()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = titleColor
  ctx.font = `900 ${subtitle ? 42 : 46}px ${UI_FONT}`
  ctx.fillText(title, x + w / 2, y + h / 2 - (subtitle ? 12 : 0))

  if (subtitle) {
    ctx.fillStyle = subtitleColor
    ctx.font = `700 18px ${DISPLAY_FONT}`
    ctx.fillText(subtitle, x + w / 2, y + h / 2 + 26)
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.restore()
}

export function drawBackground(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT)
  gradient.addColorStop(0, '#04131f')
  gradient.addColorStop(0.4, '#081423')
  gradient.addColorStop(1, '#03070c')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  const aurora = ctx.createRadialGradient(1180, 120, 30, 1180, 120, 420)
  aurora.addColorStop(0, 'rgba(97,243,255,0.18)')
  aurora.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = aurora
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  const glow = ctx.createRadialGradient(300, 900, 60, 300, 900, 560)
  glow.addColorStop(0, 'rgba(255,193,107,0.16)')
  glow.addColorStop(1, 'rgba(255,193,107,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  state.stars.forEach((star) => {
    ctx.fillStyle = `rgba(237, 250, 255, ${star.alpha})`
    ctx.beginPath()
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
    ctx.fill()
  })

  ctx.strokeStyle = 'rgba(97,243,255,0.12)'
  ctx.lineWidth = 1
  for (let x = 160; x < GAME_WIDTH - 140; x += 160) {
    ctx.beginPath()
    ctx.moveTo(x, 140)
    ctx.lineTo(x, GAME_HEIGHT - 90)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(255,193,107,0.12)'
  for (let y = 180; y < GAME_HEIGHT; y += 100) {
    ctx.beginPath()
    ctx.moveTo(120, y)
    ctx.lineTo(GAME_WIDTH - 120, y)
    ctx.stroke()
  }
}
