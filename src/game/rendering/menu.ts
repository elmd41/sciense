import { bossStages } from '../../data/stages'
import { START_BUTTON } from '../config'
import { createPlayerBuildState } from '../playerBuild'
import { createBoss, createPlayer, getAiStatusLabel, type GameRuntime } from '../runtime'
import { drawBoss, drawPlayer } from './combat'
import { DISPLAY_FONT, UI_FONT, drawActionButton, drawBackground, withAlpha } from './shared'

function drawPhaseChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  stageNumber: number,
  accent: string,
  active: boolean,
) {
  ctx.fillStyle = active ? withAlpha(accent, 0.2) : 'rgba(7, 20, 32, 0.84)'
  ctx.beginPath()
  ctx.roundRect(x, y, width, 82, 24)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, active ? 0.94 : 0.56)
  ctx.lineWidth = active ? 3 : 2
  ctx.stroke()

  if (active) {
    ctx.fillStyle = withAlpha(accent, 0.12)
    ctx.beginPath()
    ctx.roundRect(x + 10, y + 10, width - 20, 18, 9)
    ctx.fill()
  }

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
  const previewStageIndex = Math.floor(state.clockMs / 2200) % bossStages.length
  const previewStage = bossStages[previewStageIndex]
  const previewCenterX = heroX + heroW * 0.63
  const previewBossY = heroY + 222
  const previewPlayerY = heroY + 594
  const isBootLoading = state.questionBootLoading && state.questionBank.length === 0
  const aiStatusLabel = getAiStatusLabel(state)

  ctx.fillStyle = 'rgba(5, 18, 29, 0.7)'
  ctx.beginPath()
  ctx.roundRect(heroX, heroY, heroW, heroH, 42)
  ctx.fill()

  ctx.strokeStyle = withAlpha(previewStage.accent, 0.24)
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = 'rgba(97,243,255,0.12)'
  ctx.beginPath()
  ctx.roundRect(left - 8, 98, 208, 50, 21)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 15px ${DISPLAY_FONT}`
  ctx.fillText(aiStatusLabel, left + 24, 123)

  ctx.fillStyle = '#f8fdff'
  ctx.font = `900 90px ${UI_FONT}`
  ctx.fillText('知识拦截战', left, 270)

  ctx.fillStyle = 'rgba(97,243,255,0.72)'
  ctx.font = `700 22px ${DISPLAY_FONT}`
  ctx.fillText(`${bossStages[0].bossName} / ${bossStages[1].bossName} / ${bossStages[2].bossName}`, left, 308)

  ctx.fillStyle = '#d7edf6'
  ctx.font = `800 30px ${UI_FONT}`
  ctx.fillText('拖动闪避 · 自动开火', left, 342)
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText('3 次知识门 · 答对强化', left, 384)

  drawActionButton(ctx, {
    ...START_BUTTON,
    radius: 34,
    fill: 'rgba(255,193,107,0.18)',
    stroke: '#ffc16b',
    glow: `rgba(255, 193, 107, ${0.34 + pulse * 0.28})`,
    title: isBootLoading ? '装填中' : '开始任务',
    subtitle: isBootLoading ? '题库预热中' : '点按开始',
    titleColor: '#fff7e0',
    subtitleColor: '#61f3ff',
  })

  ctx.fillStyle = withAlpha(previewStage.accent, 0.11)
  ctx.beginPath()
  ctx.roundRect(heroX + 26, heroY + 26, 182, 44, 22)
  ctx.fill()

  ctx.fillStyle = previewStage.accent
  ctx.font = `700 16px ${DISPLAY_FONT}`
  ctx.fillText('战斗预览', heroX + 62, heroY + 54)

  ctx.fillStyle = 'rgba(255,193,107,0.12)'
  ctx.beginPath()
  ctx.roundRect(heroX + heroW - 198, heroY + 26, 166, 44, 22)
  ctx.fill()

  ctx.fillStyle = '#ffc16b'
  ctx.fillText(previewStage.bossName, heroX + heroW - 126, heroY + 54)

  ctx.fillStyle = 'rgba(232,253,255,0.76)'
  ctx.font = `700 20px ${UI_FONT}`
  ctx.fillText(previewStage.bossTitle, heroX + 34, heroY + 102)

  ctx.strokeStyle = withAlpha(previewStage.accent, 0.1)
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
  tunnelGlow.addColorStop(0, withAlpha(previewStage.accent, 0.22))
  tunnelGlow.addColorStop(1, withAlpha(previewStage.accent, 0))
  ctx.fillStyle = tunnelGlow
  ctx.fillRect(heroX, heroY, heroW, heroH)

  ctx.strokeStyle = withAlpha(previewStage.accent, 0.22)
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
  beamGradient.addColorStop(0, withAlpha(previewStage.accent, 0))
  beamGradient.addColorStop(0.34, withAlpha(previewStage.accent, 0.34))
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
    stagePhase: 'boss',
    stageIndex: previewStageIndex,
    boss: {
      ...createBoss(previewStage),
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
      build: {
        ...createPlayerBuildState(),
        projectileCount: 4,
        wingmanCount: 2,
        fireRateLevel: 3,
        damageLevel: 3,
      },
      overdriveMs: 2400,
    },
  })
  ctx.restore()

  drawPhaseChip(ctx, heroX + 42, heroY + 620, 156, 1, bossStages[0].accent, previewStageIndex === 0)
  drawPhaseChip(ctx, heroX + 224, heroY + 620, 156, 2, bossStages[1].accent, previewStageIndex === 1)
  drawPhaseChip(ctx, heroX + 406, heroY + 620, 156, 3, bossStages[2].accent, previewStageIndex === 2)
}
