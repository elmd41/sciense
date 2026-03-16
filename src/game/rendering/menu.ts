import { bossStages } from '../../data/stages'
import { START_BUTTON } from '../config'
import { createBoss, createPlayer, type GameRuntime } from '../runtime'
import { drawBoss, drawPlayer } from './combat'
import { DISPLAY_FONT, UI_FONT, drawActionButton, drawBackground, withAlpha } from './shared'

function drawPhaseChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  stageNumber: number,
  accent: string,
) {
  ctx.fillStyle = 'rgba(7, 20, 32, 0.84)'
  ctx.beginPath()
  ctx.roundRect(x, y, width, 82, 24)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.56)
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = accent
  ctx.font = `700 14px ${DISPLAY_FONT}`
  ctx.fillText('阶段', x + 22, y + 29)

  ctx.fillStyle = '#f6fdff'
  ctx.font = `900 34px ${UI_FONT}`
  ctx.fillText(`0${stageNumber}`, x + 22, y + 64)
}

export function drawMenu(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  drawBackground(ctx, state)

  const left = 122
  const heroX = 718
  const heroY = 92
  const heroW = 750
  const heroH = 716
  const pulse = (Math.sin(state.clockMs / 420) + 1) / 2
  const previewCenterX = heroX + heroW * 0.63
  const previewBossY = heroY + 222
  const previewPlayerY = heroY + 594
  const isBootLoading = state.questionBootLoading && state.questionBank.length === 0

  ctx.fillStyle = 'rgba(5, 18, 29, 0.7)'
  ctx.beginPath()
  ctx.roundRect(heroX, heroY, heroW, heroH, 42)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.22)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = 'rgba(97,243,255,0.12)'
  ctx.beginPath()
  ctx.roundRect(left - 8, 98, 176, 42, 21)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 16px ${DISPLAY_FONT}`
  ctx.fillText('AI 在线', left + 28, 126)

  ctx.fillStyle = '#f8fdff'
  ctx.font = `900 98px ${UI_FONT}`
  ctx.fillText('拦截主脑', left, 276)

  ctx.fillStyle = '#d7edf6'
  ctx.font = `800 30px ${UI_FONT}`
  ctx.fillText('拖动飞船闪避弹幕', left, 342)
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText('随机出题 · 战术强化 · 过载爆发', left, 384)
  ctx.fillStyle = 'rgba(232,253,255,0.76)'
  ctx.font = `600 20px ${UI_FONT}`
  ctx.fillText('每个 Boss 会在关键血线打开知识门，判断正确即可获得随机强化，连续两次判断失误则失去本轮奖励。', left, 426, 470)

  drawActionButton(ctx, {
    ...START_BUTTON,
    radius: 34,
    fill: 'rgba(255,193,107,0.18)',
    stroke: '#ffc16b',
    glow: `rgba(255, 193, 107, ${0.34 + pulse * 0.28})`,
    title: isBootLoading ? '装填中' : '开始任务',
    subtitle: isBootLoading ? '随机题库预热中' : '点击进入拦截战',
    titleColor: '#fff7e0',
    subtitleColor: '#61f3ff',
  })

  ctx.fillStyle = 'rgba(97,243,255,0.11)'
  ctx.beginPath()
  ctx.roundRect(heroX + 26, heroY + 26, 182, 44, 22)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 16px ${DISPLAY_FONT}`
  ctx.fillText('战斗预览', heroX + 62, heroY + 54)

  ctx.fillStyle = 'rgba(255,193,107,0.12)'
  ctx.beginPath()
  ctx.roundRect(heroX + heroW - 178, heroY + 26, 146, 44, 22)
  ctx.fill()

  ctx.fillStyle = '#ffc16b'
  ctx.fillText('主脑', heroX + heroW - 106, heroY + 54)

  ctx.strokeStyle = 'rgba(97,243,255,0.08)'
  ctx.lineWidth = 1.4
  ;[-220, -92, 0, 92, 220].forEach((offset) => {
    ctx.beginPath()
    ctx.moveTo(previewCenterX + offset, previewPlayerY - 46)
    ctx.lineTo(previewCenterX + offset * 0.34, previewBossY + 126)
    ctx.stroke()
  })

  const tunnelGlow = ctx.createRadialGradient(
    previewCenterX,
    previewPlayerY - 20,
    42,
    previewCenterX,
    previewPlayerY - 20,
    240,
  )
  tunnelGlow.addColorStop(0, 'rgba(97,243,255,0.22)')
  tunnelGlow.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = tunnelGlow
  ctx.fillRect(heroX, heroY, heroW, heroH)

  ctx.strokeStyle = 'rgba(97,243,255,0.18)'
  ctx.lineWidth = 2
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.beginPath()
    ctx.arc(
      previewCenterX,
      previewBossY,
      112 + ring * 34 + Math.sin(state.clockMs / 720 + ring) * 6,
      0,
      Math.PI * 2,
    )
    ctx.stroke()
  }

  const beamGradient = ctx.createLinearGradient(
    previewCenterX,
    previewPlayerY - 60,
    previewCenterX,
    previewBossY + 110,
  )
  beamGradient.addColorStop(0, 'rgba(97,243,255,0)')
  beamGradient.addColorStop(0.34, 'rgba(97,243,255,0.3)')
  beamGradient.addColorStop(1, 'rgba(255,193,107,0)')
  ctx.strokeStyle = beamGradient
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.moveTo(previewCenterX, previewPlayerY - 18)
  ctx.lineTo(previewCenterX, previewBossY + 110)
  ctx.stroke()

  ctx.save()
  ctx.translate(previewCenterX + 18, previewBossY + 6)
  ctx.rotate(Math.sin(state.clockMs / 980) * 0.06)
  ctx.scale(1.48, 1.48)
  drawBoss(ctx, {
    ...state,
    scene: 'battle',
    stageIndex: 2,
    boss: {
      ...createBoss(bossStages[2]),
      x: 0,
      y: 0,
      telegraphKind: null,
      telegraphMs: 0,
      telegraphTotalMs: 0,
    },
  })
  ctx.restore()

  ctx.save()
  ctx.translate(previewCenterX - 12, previewPlayerY)
  ctx.scale(1.8, 1.8)
  drawPlayer(ctx, {
    ...state,
    scene: 'battle',
    player: {
      ...createPlayer(),
      x: 0,
      y: 0,
      weaponLevel: 4,
      overdriveMs: 2400,
    },
  })
  ctx.restore()

  drawPhaseChip(ctx, heroX + 42, heroY + 620, 156, 1, bossStages[0].accent)
  drawPhaseChip(ctx, heroX + 224, heroY + 620, 156, 2, bossStages[1].accent)
  drawPhaseChip(ctx, heroX + 406, heroY + 620, 156, 3, bossStages[2].accent)
}
