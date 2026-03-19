import { bossStages } from '../../data/stages'
import { GAME_HEIGHT, GAME_WIDTH, NEXT_STAGE_BUTTON, RESTART_BUTTON } from '../config'
import { getActiveStage, type GameRuntime } from '../runtime'
import {
  DISPLAY_FONT,
  UI_FONT,
  drawActionButton,
  drawBackground,
  drawSurfaceChip,
  drawSurfacePanel,
} from './shared'

export function drawBanner(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.bannerTimerMs <= 0) {
    return
  }

  drawSurfacePanel(ctx, {
    x: 500,
    y: 172,
    w: 600,
    h: 74,
    accent: '#61f3ff',
    radius: 28,
    alpha: 0.94,
  })
  drawSurfaceChip(ctx, {
    x: 548,
    y: 188,
    w: 118,
    h: 28,
    accent: '#61f3ff',
    text: '战斗更新',
    fillAlpha: 0.14,
  })

  ctx.fillStyle = '#f8fdff'
  ctx.font = `900 20px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(state.stageBanner, GAME_WIDTH / 2, 220)
  ctx.textAlign = 'left'
}

export function drawQuestionHold(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'question') {
    return
  }

  ctx.fillStyle = 'rgba(4, 10, 18, 0.6)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  if (!state.questionLoading) {
    return
  }

  drawSurfacePanel(ctx, {
    x: 548,
    y: 60,
    w: 504,
    h: 76,
    accent: '#61f3ff',
    radius: 28,
    alpha: 0.96,
  })
  drawSurfaceChip(ctx, {
    x: 582,
    y: 78,
    w: 112,
    h: 28,
    accent: '#61f3ff',
    text: '知识门',
    fillAlpha: 0.14,
  })

  ctx.fillStyle = '#61f3ff'
  ctx.font = `800 24px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('题目同步中…', GAME_WIDTH / 2, 113)
  ctx.textAlign = 'left'
}

export function drawStageClear(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.fillStyle = 'rgba(6, 15, 24, 0.44)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  drawSurfacePanel(ctx, {
    x: 404,
    y: 248,
    w: 792,
    h: 376,
    accent: '#ffc16b',
    radius: 38,
    alpha: 0.98,
  })
  drawSurfaceChip(ctx, {
    x: 448,
    y: 274,
    w: 134,
    h: 32,
    accent: '#ffc16b',
    text: '阶段完成',
    fillAlpha: 0.16,
  })

  ctx.fillStyle = '#fff5df'
  ctx.font = `900 64px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('航区清空', GAME_WIDTH / 2, 382)
  ctx.font = `700 28px ${UI_FONT}`
  ctx.fillText('准备进入下一阶段', GAME_WIDTH / 2, 434)
  ctx.fillStyle = 'rgba(232,253,255,0.84)'
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText(`得分 ${state.score} · 机体 ${state.player.hp}/${state.player.maxHp} · 连击 ${state.session.maxCombo}`, GAME_WIDTH / 2, 496)
  ctx.fillText(
    state.stageIndex + 1 < bossStages.length
      ? `下一目标 ${bossStages[state.stageIndex + 1].bossName}`
      : '下一目标 进入馆长最终结算',
    GAME_WIDTH / 2,
    540,
  )
  ctx.textAlign = 'left'

  drawActionButton(ctx, {
    ...NEXT_STAGE_BUTTON,
    fill: 'rgba(255,193,107,0.16)',
    stroke: '#ffc16b',
    glow: 'rgba(255,193,107,0.28)',
    title: '进入下一阶段',
    subtitle: '点击继续推进',
    titleColor: '#fff5df',
    subtitleColor: '#61f3ff',
  })
}

export function drawStageIntro(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'battle' || state.stageIntroMs <= 0) {
    return
  }

  const stage = getActiveStage(state)
  const alpha = Math.min(1, state.stageIntroMs / 900)
  const countdown = state.stageIntroMs > 750 ? '3' : state.stageIntroMs > 450 ? '2' : state.stageIntroMs > 150 ? '1' : '出击'

  ctx.fillStyle = `rgba(4, 10, 18, ${0.22 + alpha * 0.18})`
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  drawSurfacePanel(ctx, {
    x: 372,
    y: 212,
    w: 856,
    h: 256,
    accent: stage.accent,
    radius: 38,
    alpha: 0.92 + alpha * 0.08,
  })
  drawSurfaceChip(ctx, {
    x: 420,
    y: 238,
    w: 142,
    h: 32,
    accent: stage.accent,
    text: `第 ${state.stageIndex + 1} 阶段`,
    fillAlpha: 0.14,
  })

  ctx.textAlign = 'center'
  ctx.fillStyle = '#f7fdff'
  ctx.font = `900 66px ${UI_FONT}`
  ctx.fillText(stage.bossName, GAME_WIDTH / 2, 344)

  ctx.fillStyle = 'rgba(232,253,255,0.84)'
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText(stage.intro, GAME_WIDTH / 2, 392)
  ctx.fillStyle = 'rgba(97,243,255,0.78)'
  ctx.font = `700 19px ${DISPLAY_FONT}`
  ctx.fillText('拖动闪避 · 自动开火', GAME_WIDTH / 2, 432)

  ctx.fillStyle = '#ffc16b'
  ctx.font = `900 58px ${UI_FONT}`
  ctx.fillText(countdown, GAME_WIDTH / 2, 474)
  ctx.textAlign = 'left'
}

export function drawGameOver(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.fillStyle = 'rgba(5, 12, 20, 0.76)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  drawSurfacePanel(ctx, {
    x: 420,
    y: 192,
    w: 760,
    h: 468,
    accent: '#ff8f6a',
    radius: 40,
    alpha: 0.98,
  })
  drawSurfaceChip(ctx, {
    x: 468,
    y: 220,
    w: 128,
    h: 32,
    accent: '#ff8f6a',
    text: '任务失败',
    fillAlpha: 0.16,
  })

  ctx.fillStyle = '#fff1e7'
  ctx.font = `900 72px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('任务中断', GAME_WIDTH / 2, 334)
  ctx.font = `700 30px ${UI_FONT}`
  ctx.fillText('主脑突破防线', GAME_WIDTH / 2, 404)
  ctx.fillText(`得分 ${state.score} · 连击 ${state.session.maxCombo}`, GAME_WIDTH / 2, 452)

  ctx.textAlign = 'left'
  drawActionButton(ctx, {
    ...RESTART_BUTTON,
    fill: 'rgba(97,243,255,0.14)',
    stroke: '#61f3ff',
    title: '重新发射',
    subtitle: '点击重新开始',
    titleColor: '#e8fdff',
    subtitleColor: '#d0faff',
  })
}

export function drawFinale(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const profile = state.finaleProfile
  if (!profile) {
    return
  }

  const badgeColor =
    profile.badgeStyle === 'nova'
      ? '#ffc16b'
      : profile.badgeStyle === 'aurora'
        ? '#61f3ff'
        : '#ff9a76'

  drawBackground(ctx, state)
  ctx.fillStyle = 'rgba(5, 12, 20, 0.72)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  drawSurfacePanel(ctx, {
    x: 268,
    y: 104,
    w: 1064,
    h: 664,
    accent: badgeColor,
    radius: 42,
    alpha: 0.98,
  })

  ctx.fillStyle = badgeColor
  ctx.beginPath()
  ctx.arc(GAME_WIDTH / 2, 248, 78, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#07131d'
  ctx.font = `900 44px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('AI', GAME_WIDTH / 2, 264)

  ctx.fillStyle = '#61f3ff'
  ctx.font = `800 26px ${UI_FONT}`
  ctx.fillText('馆长授予称号', GAME_WIDTH / 2, 376)

  ctx.fillStyle = '#f7fdff'
  ctx.font = `900 72px ${UI_FONT}`
  ctx.fillText(profile.title, GAME_WIDTH / 2, 460)

  ctx.font = `700 30px ${UI_FONT}`
  ctx.fillText(profile.summary, GAME_WIDTH / 2, 536, 820)
  ctx.fillText(`总得分 ${state.score} · 正确回答 ${state.session.correctCount} 题`, GAME_WIDTH / 2, 596)
  ctx.fillText(`最高连击 ${state.session.maxCombo} · 失误 ${state.session.mistakes}`, GAME_WIDTH / 2, 638)

  ctx.textAlign = 'left'
  drawActionButton(ctx, {
    ...RESTART_BUTTON,
    fill: 'rgba(97,243,255,0.14)',
    stroke: '#61f3ff',
    title: '再来一局',
    subtitle: '点击重新开始',
    titleColor: '#e8fdff',
    subtitleColor: '#d0faff',
  })
}
