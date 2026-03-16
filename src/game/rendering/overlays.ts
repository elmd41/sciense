import { bossStages } from '../../data/stages'
import { GAME_HEIGHT, GAME_WIDTH, NEXT_STAGE_BUTTON, RESTART_BUTTON } from '../config'
import { getActiveStage, type GameRuntime } from '../runtime'
import { UI_FONT, drawActionButton, drawBackground } from './shared'

export function drawBanner(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.bannerTimerMs <= 0) {
    return
  }

  ctx.fillStyle = 'rgba(5, 13, 22, 0.68)'
  ctx.beginPath()
  ctx.roundRect(532, 182, 536, 54, 22)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.3)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = 'rgba(97,243,255,0.18)'
  ctx.beginPath()
  ctx.roundRect(570, 194, 460, 8, 4)
  ctx.fill()

  ctx.fillStyle = '#f8fdff'
  ctx.font = `900 22px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(state.stageBanner, GAME_WIDTH / 2, 218)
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

  ctx.fillStyle = 'rgba(7, 18, 29, 0.8)'
  ctx.beginPath()
  ctx.roundRect(582, 72, 436, 54, 20)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.22)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 22px ${UI_FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(
    state.questionReason === 'revive' ? '紧急复飞题同步中…' : '战术知识面板同步中…',
    GAME_WIDTH / 2,
    107,
  )
  ctx.textAlign = 'left'
}

export function drawStageClear(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.fillStyle = 'rgba(232,253,255,0.84)'
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText(`当前得分 ${state.score}`, GAME_WIDTH / 2, 470)
  ctx.fillText(`机体剩余 ${state.player.hp}/${state.player.maxHp}   最高连击 ${state.session.maxCombo}`, GAME_WIDTH / 2, 506)
  ctx.fillText(
    state.stageIndex + 1 < bossStages.length
      ? `下一目标 ${bossStages[state.stageIndex + 1].bossName}`
      : '下一目标 进入馆长最终结算',
    GAME_WIDTH / 2,
    542,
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

  ctx.fillStyle = `rgba(7, 18, 29, ${0.76 + alpha * 0.1})`
  ctx.beginPath()
  ctx.roundRect(420, 246, 760, 196, 36)
  ctx.fill()

  ctx.strokeStyle = `rgba(97,243,255,${0.24 + alpha * 0.22})`
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#61f3ff'
  ctx.font = `800 28px ${UI_FONT}`
  ctx.fillText(`第 ${state.stageIndex + 1} 阶段`, GAME_WIDTH / 2, 304)

  ctx.fillStyle = '#f7fdff'
  ctx.font = `900 66px ${UI_FONT}`
  ctx.fillText(stage.bossName, GAME_WIDTH / 2, 374)

  ctx.fillStyle = 'rgba(232,253,255,0.84)'
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText(stage.intro, GAME_WIDTH / 2, 414)

  ctx.fillStyle = '#ffc16b'
  ctx.font = `900 58px ${UI_FONT}`
  ctx.fillText(countdown, GAME_WIDTH / 2, 478)
  ctx.textAlign = 'left'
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
  ctx.fillText('主脑已突破当前防线，拦截舰需要重新部署。', GAME_WIDTH / 2, 394)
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
  ctx.fillText(`总得分 ${state.score}   正确回答 ${state.session.correctCount} 题`, GAME_WIDTH / 2, 596)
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
