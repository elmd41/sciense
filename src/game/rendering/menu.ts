import { bossStages } from '../../data/stages'
import { GAME_WIDTH, START_BUTTON } from '../config'
import { createPlayerBuildState } from '../playerBuild'
import { createBoss, createPlayer, type GameRuntime } from '../runtime'
import { drawBoss, drawPlayer } from './combat'
import { UI_FONT, drawActionButton, drawBackground } from './shared'

export function drawMenu(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  drawBackground(ctx, state)

  const pulse = (Math.sin(state.clockMs / 420) + 1) / 2
  const previewStageIndex = Math.floor(state.clockMs / 2200) % bossStages.length
  const previewStage = bossStages[previewStageIndex]
  const previewCenterX = GAME_WIDTH / 2
  const previewBossY = 300
  const previewPlayerY = 580
  const isBootLoading = state.questionBootLoading && state.questionBank.length === 0

  // Boss 飞机 - 居中显示
  ctx.save()
  ctx.translate(previewCenterX, previewBossY)
  ctx.rotate(Math.sin(state.clockMs / 980) * 0.04)
  ctx.scale(1.2, 1.2)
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

  // 玩家飞机 - 居中显示
  ctx.save()
  ctx.translate(previewCenterX, previewPlayerY)
  ctx.scale(1.2, 1.2)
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

  // 标题 - 机甲科技风格（最后绘制，确保在最上层）
  const titleY = 150
  const titleText = '知识拦截战'
  
  ctx.save()
  ctx.textAlign = 'center'
  ctx.font = `italic 900 110px ${UI_FONT}`
  
  // 多层描边 - 机械装甲感
  ctx.strokeStyle = '#0a1628'
  ctx.lineWidth = 12
  ctx.strokeText(titleText, previewCenterX, titleY)
  
  ctx.strokeStyle = '#1e3a5f'
  ctx.lineWidth = 8
  ctx.strokeText(titleText, previewCenterX, titleY)
  
  ctx.strokeStyle = '#00d4ff'
  ctx.lineWidth = 4
  ctx.strokeText(titleText, previewCenterX, titleY)
  
  // 青色发光主体
  ctx.shadowColor = '#00d4ff'
  ctx.shadowBlur = 25
  ctx.fillStyle = '#e0f7ff'
  ctx.fillText(titleText, previewCenterX, titleY)
  
  ctx.restore()

  // 科技装饰线条
  ctx.save()
  ctx.strokeStyle = '#00d4ff'
  ctx.lineWidth = 2
  ctx.shadowColor = '#00d4ff'
  ctx.shadowBlur = 8
  
  // 左侧装饰
  ctx.beginPath()
  ctx.moveTo(previewCenterX - 320, titleY - 60)
  ctx.lineTo(previewCenterX - 280, titleY - 40)
  ctx.lineTo(previewCenterX - 280, titleY + 20)
  ctx.lineTo(previewCenterX - 320, titleY + 40)
  ctx.stroke()
  
  // 右侧装饰
  ctx.beginPath()
  ctx.moveTo(previewCenterX + 320, titleY - 60)
  ctx.lineTo(previewCenterX + 280, titleY - 40)
  ctx.lineTo(previewCenterX + 280, titleY + 20)
  ctx.lineTo(previewCenterX + 320, titleY + 40)
  ctx.stroke()
  
  // 上下扫描线
  ctx.lineWidth = 1
  ctx.setLineDash([5, 10])
  ctx.beginPath()
  ctx.moveTo(previewCenterX - 300, titleY - 85)
  ctx.lineTo(previewCenterX + 300, titleY - 85)
  ctx.moveTo(previewCenterX - 300, titleY + 35)
  ctx.lineTo(previewCenterX + 300, titleY + 35)
  ctx.stroke()
  
  ctx.restore()
  ctx.textAlign = 'left'

  // 开始按钮 - 居中底部
  const buttonX = previewCenterX - START_BUTTON.w / 2
  drawActionButton(ctx, {
    ...START_BUTTON,
    x: buttonX,
    radius: 34,
    fill: 'rgba(255,193,107,0.18)',
    stroke: '#ffc16b',
    glow: `rgba(255, 193, 107, ${0.34 + pulse * 0.28})`,
    title: isBootLoading ? '装填中' : '开始任务',
    subtitle: isBootLoading ? '题库预热中' : '点按开始',
    titleColor: '#fff7e0',
    subtitleColor: '#61f3ff',
  })
}
