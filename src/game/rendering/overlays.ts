import { GAME_HEIGHT, GAME_WIDTH, NEXT_STAGE_BUTTON, RESTART_BUTTON } from '../config'
import type { GameRuntime } from '../runtime'
import { UI_FONT, drawActionButton, drawBackground } from './shared'

export function drawBanner(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.bannerTimerMs <= 0) {
    return
  }

  ctx.fillStyle = 'rgba(5, 13, 22, 0.8)'
  ctx.beginPath()
  ctx.roundRect(496, 228, 608, 96, 30)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.3)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#f8fdff'
  ctx.font = `800 34px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(state.stageBanner, GAME_WIDTH / 2, 288)
  ctx.textAlign = 'left'
}

export function drawQuestionHold(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene !== 'question') {
    return
  }

  ctx.fillStyle = 'rgba(4, 10, 18, 0.5)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  ctx.fillStyle = 'rgba(7, 18, 29, 0.76)'
  ctx.beginPath()
  ctx.roundRect(504, 334, 592, 118, 30)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.32)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 26px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(
    state.questionLoading
      ? state.questionReason === 'revive'
        ? '紧急复飞问题生成中…'
        : 'AI 馆长正在生成 15 秒问题…'
      : state.questionReason === 'revive'
        ? '完成紧急问答后即可复飞'
        : '问题已就绪，请在弹窗中完成回答',
    GAME_WIDTH / 2,
    404,
  )
  ctx.textAlign = 'left'
}

export function drawStageClear(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = 'rgba(6, 15, 24, 0.44)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  ctx.fillStyle = 'rgba(255,193,107,0.12)'
  ctx.beginPath()
  ctx.roundRect(444, 282, 712, 334, 34)
  ctx.fill()
  ctx.strokeStyle = '#ffc16b'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.fillStyle = '#fff5df'
  ctx.font = `900 64px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('航区清空', GAME_WIDTH / 2, 372)
  ctx.font = `700 28px ${UI_FONT}`
  ctx.fillText('核心残骸已经清除，准备进入下一阶段拦截。', GAME_WIDTH / 2, 424)
  ctx.textAlign = 'left'

  drawActionButton(ctx, {
    ...NEXT_STAGE_BUTTON,
    fill: 'rgba(255,193,107,0.16)',
    stroke: '#ffc16b',
    glow: 'rgba(255,193,107,0.28)',
    title: '进入下一阶段',
    subtitle: '也可按 Enter',
    titleColor: '#fff5df',
    subtitleColor: '#61f3ff',
  })
}

export function drawGameOver(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.fillStyle = 'rgba(5, 12, 20, 0.76)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  ctx.fillStyle = 'rgba(255,143,106,0.14)'
  ctx.beginPath()
  ctx.roundRect(428, 208, 744, 438, 38)
  ctx.fill()
  ctx.strokeStyle = '#ff8f6a'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.fillStyle = '#fff1e7'
  ctx.font = `900 72px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('任务中断', GAME_WIDTH / 2, 330)
  ctx.font = `700 30px ${UI_FONT}`
  ctx.fillText('正式版中这里将保留给极端失败分支。', GAME_WIDTH / 2, 394)
  ctx.fillText(`得分 ${state.score}   最高连击 ${state.session.maxCombo}`, GAME_WIDTH / 2, 440)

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

  ctx.fillStyle = 'rgba(8, 18, 31, 0.92)'
  ctx.beginPath()
  ctx.roundRect(268, 104, 1064, 664, 42)
  ctx.fill()
  ctx.strokeStyle = badgeColor
  ctx.lineWidth = 4
  ctx.stroke()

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
  ctx.fillText(`总得分 ${state.score}   正确回答 ${state.session.correctCount}/9`, GAME_WIDTH / 2, 596)
  ctx.fillText(`最高连击 ${state.session.maxCombo}   失误 ${state.session.mistakes}`, GAME_WIDTH / 2, 638)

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
