import type { GameRuntime, StageEnemy } from '../runtime'
import { withAlpha } from './shared'

function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
) {
  const glow = ctx.createRadialGradient(x, y, 6, x, y, radius)
  glow.addColorStop(0, withAlpha('#f5fbff', alpha * 0.28))
  glow.addColorStop(0.45, withAlpha(color, alpha * 0.34))
  glow.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

function drawStageEnemyHp(
  ctx: CanvasRenderingContext2D,
  enemy: StageEnemy,
  accent: string,
) {
  const width = enemy.r * 2.3
  const left = enemy.x - width / 2
  const top = enemy.y - enemy.r - 18
  const ratio = enemy.hp / Math.max(1, enemy.maxHp)

  ctx.fillStyle = 'rgba(7, 18, 28, 0.86)'
  ctx.beginPath()
  ctx.roundRect(left, top, width, 5, 3)
  ctx.fill()

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(left, top, width * ratio, 5, 3)
  ctx.fill()
}

function drawScout(ctx: CanvasRenderingContext2D, enemy: StageEnemy) {
  const accent = '#61f3ff'
  drawGlow(ctx, enemy.x, enemy.y + 8, 40, accent, 0.8)

  ctx.save()
  ctx.translate(enemy.x, enemy.y)
  ctx.rotate(Math.sin((enemy.patternClockMs + enemy.x) / 180) * 0.08)
  ctx.fillStyle = enemy.hitFlashMs > 0 ? '#effcff' : '#122432'
  ctx.beginPath()
  ctx.moveTo(0, -20)
  ctx.lineTo(18, 14)
  ctx.lineTo(0, 6)
  ctx.lineTo(-18, 14)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.88)
  ctx.lineWidth = 2.4
  ctx.stroke()

  ctx.fillStyle = '#eefcff'
  ctx.beginPath()
  ctx.ellipse(0, -4, 5, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  drawStageEnemyHp(ctx, enemy, accent)
}

function drawForgeBuoy(ctx: CanvasRenderingContext2D, enemy: StageEnemy) {
  const accent = '#ffc16b'
  drawGlow(ctx, enemy.x, enemy.y, 54, accent, 0.74)

  ctx.fillStyle = 'rgba(0,0,0,0.26)'
  ctx.beginPath()
  ctx.ellipse(enemy.x, enemy.y + enemy.r + 14, 26, 8, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(enemy.x, enemy.y)
  ctx.rotate(Math.sin((enemy.patternClockMs + enemy.y) / 320) * 0.1)
  ctx.fillStyle = enemy.hitFlashMs > 0 ? '#fff3de' : '#1e1e25'
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(22, 0)
  ctx.lineTo(0, 24)
  ctx.lineTo(-22, 0)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.92)
  ctx.lineWidth = 2.8
  ctx.stroke()

  ctx.fillStyle = '#ffdca3'
  ctx.beginPath()
  ctx.arc(0, 0, 8, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.42)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 15, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  drawStageEnemyHp(ctx, enemy, accent)
}

function drawTerminal(ctx: CanvasRenderingContext2D, enemy: StageEnemy) {
  const accent = '#9bfec9'
  drawGlow(ctx, enemy.x, enemy.y + 6, 46, accent, 0.82)

  ctx.save()
  ctx.translate(enemy.x, enemy.y)
  ctx.rotate(Math.sin((enemy.patternClockMs + enemy.x + enemy.y) / 260) * 0.08)
  ctx.fillStyle = enemy.hitFlashMs > 0 ? '#edfff3' : '#12242a'
  ctx.beginPath()
  for (let index = 0; index < 6; index += 1) {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / 6
    const radius = index % 2 === 0 ? 20 : 17
    const px = Math.cos(angle) * radius
    const py = Math.sin(angle) * radius
    if (index === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  }
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.92)
  ctx.lineWidth = 2.4
  ctx.stroke()

  ctx.fillStyle = '#effff5'
  ctx.beginPath()
  ctx.roundRect(-6, -8, 12, 16, 5)
  ctx.fill()
  ctx.restore()

  drawStageEnemyHp(ctx, enemy, accent)
}

export function drawStageEnemies(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale' || state.enemies.length === 0) {
    return
  }

  state.enemies.forEach((enemy) => {
    switch (enemy.kind) {
      case 'scout':
        drawScout(ctx, enemy)
        break
      case 'forge-buoy':
        drawForgeBuoy(ctx, enemy)
        break
      case 'terminal-subunit':
        drawTerminal(ctx, enemy)
        break
    }
  })
}
