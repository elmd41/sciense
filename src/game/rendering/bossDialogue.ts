import { GAME_HEIGHT, GAME_WIDTH } from '../config'
import { getActiveStage, type GameRuntime } from '../runtime'
import { UI_FONT, drawSurfaceChip, drawSurfacePanel, withAlpha } from './shared'

function buildDialogueLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const characters = Array.from(text)
  const lines: string[] = []
  let line = ''

  characters.forEach((character) => {
    const nextLine = `${line}${character}`
    if (line.length > 0 && ctx.measureText(nextLine).width > maxWidth) {
      lines.push(line)
      line = character
      return
    }

    line = nextLine
  })

  if (line.length > 0) {
    lines.push(line)
  }

  return lines
}

export function drawBossDialogue(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (!state.bossDialogue.visible || state.bossDialogue.text.length === 0) {
    return
  }

  const stage = getActiveStage(state)
  const life = state.bossDialogue.ttlMs / Math.max(1, state.bossDialogue.maxTtlMs)
  const progress = 1 - life
  const alpha = Math.min(1, progress * 2.4, life < 0.18 ? life / 0.18 : 1)
  const anchorX = state.bossDialogue.anchorX
  const anchorY = state.bossDialogue.anchorY
  const alignRight = anchorX > GAME_WIDTH / 2
  const placeBelow = anchorY < 150
  const width = 450
  const paddingX = 30
  const paddingTop = 26
  const paddingBottom = 28
  const lineHeight = 34

  ctx.save()
  ctx.globalAlpha = Math.max(0, alpha)
  ctx.font = `800 28px ${UI_FONT}`
  const lines = buildDialogueLines(ctx, state.bossDialogue.text, width - paddingX * 2)
  const contentHeight = lines.length * lineHeight
  const height = paddingTop + 30 + 18 + contentHeight + paddingBottom
  const x = Math.max(
    34,
    Math.min(
      GAME_WIDTH - width - 34,
      alignRight ? anchorX - width - 42 : anchorX + 42,
    ),
  )
  const y = placeBelow
    ? Math.max(36, Math.min(GAME_HEIGHT - height - 32, anchorY + 48))
    : Math.max(36, Math.min(GAME_HEIGHT - height - 32, anchorY - height - 54))
  const tailBaseX = alignRight ? x + width - 104 : x + 104
  const tailBaseY = placeBelow ? y : y + height
  const tailTipY = placeBelow ? anchorY + 16 : anchorY + 12

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.beginPath()
  if (placeBelow) {
    ctx.moveTo(tailBaseX - 20, tailBaseY + 8)
    ctx.lineTo(tailBaseX + 20, tailBaseY + 8)
    ctx.lineTo(anchorX + 8, tailTipY + 10)
  } else {
    ctx.moveTo(tailBaseX - 20, tailBaseY + 8)
    ctx.lineTo(tailBaseX + 20, tailBaseY + 8)
    ctx.lineTo(anchorX + 8, tailTipY + 14)
  }
  ctx.closePath()
  ctx.fill()

  drawSurfacePanel(ctx, {
    x,
    y,
    w: width,
    h: height,
    accent: stage.accent,
    radius: 28,
    alpha: 0.98,
  })

  ctx.fillStyle = 'rgba(9, 28, 43, 0.96)'
  ctx.beginPath()
  if (placeBelow) {
    ctx.moveTo(tailBaseX - 18, tailBaseY + 1)
    ctx.lineTo(tailBaseX + 16, tailBaseY + 1)
    ctx.lineTo(anchorX, tailTipY)
  } else {
    ctx.moveTo(tailBaseX - 18, tailBaseY - 1)
    ctx.lineTo(tailBaseX + 16, tailBaseY - 1)
    ctx.lineTo(anchorX, tailTipY)
  }
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(stage.accent, 0.9)
  ctx.lineWidth = 4
  ctx.beginPath()
  if (placeBelow) {
    ctx.moveTo(tailBaseX - 18, tailBaseY + 1)
    ctx.lineTo(tailBaseX + 16, tailBaseY + 1)
    ctx.lineTo(anchorX, tailTipY)
  } else {
    ctx.moveTo(tailBaseX - 18, tailBaseY - 1)
    ctx.lineTo(tailBaseX + 16, tailBaseY - 1)
    ctx.lineTo(anchorX, tailTipY)
  }
  ctx.closePath()
  ctx.stroke()

  drawSurfaceChip(ctx, {
    x: x + 24,
    y: y + 20,
    w: 118,
    h: 30,
    accent: stage.accent,
    text: state.bossDialogue.kind === 'intro' ? 'BOSS 入场' : 'BOSS 升级',
    fillAlpha: 0.14,
  })

  ctx.fillStyle = '#eefaff'
  ctx.font = `800 28px ${UI_FONT}`
  ctx.textAlign = 'left'
  lines.forEach((line, index) => {
    ctx.fillText(line, x + paddingX, y + paddingTop + 56 + index * lineHeight)
  })

  ctx.restore()
}
