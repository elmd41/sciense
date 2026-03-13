import { GAME_HEIGHT, GAME_WIDTH } from '../config'
import type { GameRuntime } from '../runtime'

export const UI_FONT = '"Noto Sans SC", sans-serif'
export const DISPLAY_FONT = 'Orbitron, "Noto Sans SC", sans-serif'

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

  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()

  ctx.strokeStyle = stroke
  ctx.lineWidth = 4
  ctx.stroke()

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
