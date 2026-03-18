import { GAME_HEIGHT, GAME_WIDTH } from '../config'
import { getActiveStage, type GameRuntime } from '../runtime'
import { UI_FONT, withAlpha } from './shared'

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
  const placeBelow = anchorY < 140
  const width = 418
  const paddingX = 26
  const paddingTop = 24
  const paddingBottom = 26
  const lineHeight = 32

  ctx.save()
  ctx.globalAlpha = Math.max(0, alpha)
  ctx.font = `900 28px ${UI_FONT}`
  const lines = buildDialogueLines(ctx, state.bossDialogue.text, width - paddingX * 2)
  const contentHeight = lines.length * lineHeight
  const height = paddingTop + 28 + 18 + contentHeight + paddingBottom
  const x = Math.max(
    34,
    Math.min(
      GAME_WIDTH - width - 34,
      alignRight ? anchorX - width - 36 : anchorX + 36,
    ),
  )
  const y = placeBelow
    ? Math.max(36, Math.min(GAME_HEIGHT - height - 32, anchorY + 42))
    : Math.max(36, Math.min(GAME_HEIGHT - height - 32, anchorY - height - 48))
  const tailX = alignRight ? x + width - 94 : x + 94
  const tailY = placeBelow ? y : y + height

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.beginPath()
  ctx.roundRect(x + 10, y + 12, width, height, 26)
  ctx.fill()

  ctx.fillStyle = 'rgba(250, 253, 255, 0.98)'
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 26)
  ctx.fill()

  ctx.beginPath()
  if (placeBelow) {
    ctx.moveTo(tailX - 22, tailY + 2)
    ctx.lineTo(tailX + 12, tailY + 2)
    ctx.lineTo(anchorX, anchorY + 10)
  } else {
    ctx.moveTo(tailX - 22, tailY - 2)
    ctx.lineTo(tailX + 12, tailY - 2)
    ctx.lineTo(anchorX, anchorY + 10)
  }
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = withAlpha(stage.accent, 0.92)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 26)
  ctx.stroke()

  ctx.beginPath()
  if (placeBelow) {
    ctx.moveTo(tailX - 22, tailY + 2)
    ctx.lineTo(tailX + 12, tailY + 2)
    ctx.lineTo(anchorX, anchorY + 10)
  } else {
    ctx.moveTo(tailX - 22, tailY - 2)
    ctx.lineTo(tailX + 12, tailY - 2)
    ctx.lineTo(anchorX, anchorY + 10)
  }
  ctx.closePath()
  ctx.stroke()

  ctx.fillStyle = withAlpha(stage.accent, 0.15)
  ctx.beginPath()
  ctx.roundRect(x + 18, y + 18, 108, 32, 16)
  ctx.fill()

  ctx.fillStyle = stage.accent
  ctx.font = `900 18px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(state.bossDialogue.kind === 'intro' ? 'BOSS 入场' : 'BOSS 升级', x + 72, y + 40)

  ctx.fillStyle = '#09131e'
  ctx.font = `900 28px ${UI_FONT}`
  ctx.textAlign = 'left'
  lines.forEach((line, index) => {
    ctx.fillText(line, x + paddingX, y + paddingTop + 46 + index * lineHeight)
  })

  ctx.restore()
}
