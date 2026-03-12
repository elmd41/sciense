import { bossStages } from '../data/stages'
import { GAME_HEIGHT, GAME_WIDTH, RESTART_BUTTON, START_BUTTON } from './config'
import { createBoss, createPlayer, getActiveStage, type GameRuntime } from './runtime'

function withAlpha(color: string, alpha: number) {
  if (!color.startsWith('#') || color.length !== 7) {
    return color
  }

  const r = Number.parseInt(color.slice(1, 3), 16)
  const g = Number.parseInt(color.slice(3, 5), 16)
  const b = Number.parseInt(color.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function drawBackground(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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

function drawBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const stage = getActiveStage(state)
  const { x, y, r } = state.boss

  ctx.save()
  ctx.translate(x, y)

  const halo = ctx.createRadialGradient(0, 0, 24, 0, 0, r + 60)
  halo.addColorStop(0, withAlpha(stage.accent, 0.25))
  halo.addColorStop(1, withAlpha(stage.accent, 0))
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, r + 64, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = stage.accent
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(0, 0, r + 16, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = state.boss.hitFlashMs > 0 ? '#fff5d6' : '#101924'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  for (let index = 0; index < 6; index += 1) {
    const angle = (Math.PI * 2 * index) / 6 + state.clockMs / 2200
    const armX = Math.cos(angle) * (r + 18)
    const armY = Math.sin(angle) * (r + 18)
    ctx.strokeStyle = 'rgba(255,193,107,0.75)'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(armX * 0.46, armY * 0.46)
    ctx.lineTo(armX, armY)
    ctx.stroke()
  }

  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.arc(0, 0, 26, 0, Math.PI * 2)
  ctx.fill()

  if (state.questionIndex < stage.waves.length) {
    ctx.strokeStyle = 'rgba(255,193,107,0.78)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, r + 36 + Math.sin(state.clockMs / 160) * 4, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const { x, y, r } = state.player
  const glow = ctx.createRadialGradient(x, y, 16, x, y, r + 38)
  glow.addColorStop(0, 'rgba(97,243,255,0.45)')
  glow.addColorStop(1, 'rgba(97,243,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, r + 38, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = state.player.hitFlashMs > 0 ? '#fff0d3' : '#9cfbff'
  ctx.beginPath()
  ctx.moveTo(x, y - 40)
  ctx.lineTo(x + 30, y + 20)
  ctx.lineTo(x, y + 12)
  ctx.lineTo(x - 30, y + 20)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#163549'
  ctx.beginPath()
  ctx.arc(x, y - 8, 12, 0, Math.PI * 2)
  ctx.fill()

  if (state.player.weaponLevel >= 2) {
    ctx.fillStyle = 'rgba(97,243,255,0.88)'
    ctx.beginPath()
    ctx.roundRect(x - 44, y - 4, 14, 34, 7)
    ctx.roundRect(x + 30, y - 4, 14, 34, 7)
    ctx.fill()
  }

  if (state.player.weaponLevel >= 3) {
    ctx.fillStyle = 'rgba(255,193,107,0.92)'
    ctx.beginPath()
    ctx.moveTo(x - 50, y + 8)
    ctx.lineTo(x - 84, y + 28)
    ctx.lineTo(x - 36, y + 24)
    ctx.closePath()
    ctx.moveTo(x + 50, y + 8)
    ctx.lineTo(x + 84, y + 28)
    ctx.lineTo(x + 36, y + 24)
    ctx.closePath()
    ctx.fill()
  }

  if (state.player.weaponLevel >= 4) {
    ctx.strokeStyle = 'rgba(255,193,107,0.95)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x, y - 44)
    ctx.lineTo(x, y - 84)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(255,179,104,0.75)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(x - 20, y + 12)
  ctx.lineTo(x - 32, y + 42)
  ctx.moveTo(x + 20, y + 12)
  ctx.lineTo(x + 32, y + 42)
  ctx.stroke()

  if (state.player.overdriveMs > 0) {
    ctx.strokeStyle = 'rgba(255,193,107,0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y, r + 12 + Math.sin(state.clockMs / 120) * 6, 0, Math.PI * 2)
    ctx.stroke()
  }
}

function drawBullets(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.bullets.forEach((bullet) => {
    ctx.fillStyle =
      bullet.owner === 'player'
        ? bullet.damage >= 7
          ? '#ffc16b'
          : '#61f3ff'
        : '#ff8f6a'

    ctx.beginPath()
    ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle =
      bullet.owner === 'player' ? 'rgba(97,243,255,0.34)' : 'rgba(255,143,106,0.28)'
    ctx.lineWidth = bullet.owner === 'player' ? 3 : 2
    ctx.beginPath()
    ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.5)
    ctx.lineTo(bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02)
    ctx.stroke()
  })
}

function drawPulses(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.pulses.forEach((pulse) => {
    ctx.strokeStyle = withAlpha(pulse.color, pulse.alpha)
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2)
    ctx.stroke()
  })
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale') {
    return
  }

  const stage = getActiveStage(state)

  ctx.fillStyle = 'rgba(6, 16, 28, 0.82)'
  ctx.beginPath()
  ctx.roundRect(36, GAME_HEIGHT - 168, 540, 132, 28)
  ctx.fill()

  ctx.fillStyle = 'rgba(6, 16, 28, 0.82)'
  ctx.beginPath()
  ctx.roundRect(GAME_WIDTH - 468, GAME_HEIGHT - 168, 432, 132, 28)
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.font = '700 22px "Segoe UI", sans-serif'
  ctx.fillText(state.aiMode === 'live' ? 'AI LIVE' : 'AI Fallback', 72, GAME_HEIGHT - 128)
  ctx.fillText(`问题 ${Math.min(state.questionIndex + 1, 3)}/3`, 72, 56)

  ctx.fillStyle = '#f2fbff'
  ctx.font = '600 24px "Segoe UI", sans-serif'
  ctx.fillText(state.hudMessage.text, 72, GAME_HEIGHT - 86, 470)

  ctx.fillStyle = '#ffc16b'
  ctx.font = '700 22px "Segoe UI", sans-serif'
  ctx.fillText(`生命 ${state.player.shield}`, GAME_WIDTH - 430, GAME_HEIGHT - 124)
  ctx.fillText(
    `火力 ${['MK-I', 'MK-II', 'MK-III', 'MK-IV'][state.player.weaponLevel - 1] ?? 'MK-I'}`,
    GAME_WIDTH - 430,
    GAME_HEIGHT - 90,
  )
  ctx.fillText(`连击 ${state.session.combo}`, GAME_WIDTH - 430, GAME_HEIGHT - 56)

  ctx.fillStyle = 'rgba(10, 22, 34, 0.92)'
  ctx.beginPath()
  ctx.roundRect(1020, 70, 400, 22, 11)
  ctx.fill()
  ctx.fillStyle = '#ffba6e'
  ctx.beginPath()
  ctx.roundRect(1020, 70, (state.boss.hp / state.boss.maxHp) * 400, 22, 11)
  ctx.fill()

  ctx.fillStyle = '#f7fdff'
  ctx.font = '700 24px "Segoe UI", sans-serif'
  ctx.fillText(stage.bossName, 1020, 56)

  ctx.fillStyle = '#61f3ff'
  ctx.fillText(`阶段 ${state.stageIndex + 1}/3`, 72, 92)
  ctx.fillText(`得分 ${state.score}`, 72, 126)

  const questionCountdown =
    state.questionIndex >= 3
      ? '终结窗口已开启'
      : state.questionPaused
        ? state.questionReason === 'revive'
          ? '紧急复飞问答'
          : '知识门开启中'
        : `${Math.max(0, Math.ceil((state.nextQuestionAtMs - state.stageElapsedMs) / 1000))}s 后出题`

  ctx.fillStyle = 'rgba(215,251,255,0.76)'
  ctx.font = '600 20px "Segoe UI", sans-serif'
  ctx.fillText(questionCountdown, 260, 57)

  const timerProgress =
    state.questionIndex >= 3
      ? 1
      : Math.min(1, state.stageElapsedMs / Math.max(1, state.nextQuestionAtMs))
  ctx.fillStyle = 'rgba(10,22,34,0.9)'
  ctx.beginPath()
  ctx.roundRect(260, 72, 280, 14, 7)
  ctx.fill()
  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.roundRect(260, 72, 280 * timerProgress, 14, 7)
  ctx.fill()
}

function drawBanner(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.font = '800 34px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(state.stageBanner, GAME_WIDTH / 2, 288)
  ctx.textAlign = 'left'
}

function drawMenu(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  drawBackground(ctx, state)

  ctx.fillStyle = 'rgba(8, 18, 31, 0.78)'
  ctx.beginPath()
  ctx.roundRect(90, 82, 736, 634, 36)
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.3)'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#61f3ff'
  ctx.font = '800 30px "Segoe UI", sans-serif'
  ctx.fillText('AI 星舰馆长挑战站', 142, 166)

  ctx.fillStyle = '#f7fdff'
  ctx.font = '900 74px "Segoe UI", sans-serif'
  ctx.fillText('拦截机械巨像', 140, 258)

  ctx.font = '600 30px "Segoe UI", sans-serif'
  ctx.fillText('15 秒一个 AI 问题门，答完才能继续推进 Boss 战。', 144, 348)
  ctx.fillText('飞船坠毁后触发紧急问答，通过后可以直接复飞。', 144, 400)
  ctx.fillText('武器升级会直接改变火力形态和飞船外观。', 144, 452)

  ;[
    { x: 144, y: 508, w: 190, text: '触屏优先' },
    { x: 356, y: 508, w: 216, text: 'AI 临场出题' },
    { x: 594, y: 508, w: 182, text: '正式风格' },
  ].forEach((chip) => {
    ctx.fillStyle = 'rgba(97,243,255,0.12)'
    ctx.beginPath()
    ctx.roundRect(chip.x, chip.y, chip.w, 54, 27)
    ctx.fill()
    ctx.fillStyle = '#d7fbff'
    ctx.font = '700 24px "Segoe UI", sans-serif'
    ctx.fillText(chip.text, chip.x + 26, chip.y + 35)
  })

  ctx.fillStyle = 'rgba(255,193,107,0.18)'
  ctx.beginPath()
  ctx.roundRect(START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 30)
  ctx.fill()
  ctx.strokeStyle = '#ffc16b'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.fillStyle = '#fff7e0'
  ctx.font = '900 40px "Segoe UI", sans-serif'
  ctx.fillText('进入任务', START_BUTTON.x + 78, START_BUTTON.y + 63)

  ctx.fillStyle = '#61f3ff'
  ctx.font = '700 22px "Segoe UI", sans-serif'
  ctx.fillText('按 F 可全屏', 144, 606)

  ctx.save()
  ctx.translate(1142, 418)
  ctx.rotate(Math.sin(state.clockMs / 900) * 0.06)
  ctx.scale(1.58, 1.58)
  drawBoss(ctx, {
    ...state,
    scene: 'battle',
    stageIndex: 2,
    boss: { ...createBoss(bossStages[2]), x: 0, y: 0 },
  })
  ctx.restore()

  ctx.save()
  ctx.translate(1140, 714)
  ctx.scale(1.72, 1.72)
  drawPlayer(ctx, {
    ...state,
    scene: 'battle',
    player: {
      ...createPlayer(),
      x: 0,
      y: 0,
      weaponLevel: 4,
      overdriveMs: 3000,
    },
  })
  ctx.restore()
}

function drawQuestionHold(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.font = '700 26px "Segoe UI", sans-serif'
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

function drawStageClear(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = 'rgba(6, 15, 24, 0.44)'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  ctx.fillStyle = 'rgba(255,193,107,0.12)'
  ctx.beginPath()
  ctx.roundRect(454, 304, 692, 176, 34)
  ctx.fill()
  ctx.strokeStyle = '#ffc16b'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.fillStyle = '#fff5df'
  ctx.font = '900 64px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('航区清空', GAME_WIDTH / 2, 388)
  ctx.font = '700 28px "Segoe UI", sans-serif'
  ctx.fillText('点击任意位置，进入下一阶段', GAME_WIDTH / 2, 434)
  ctx.textAlign = 'left'
}

function drawGameOver(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.font = '900 72px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('任务中断', GAME_WIDTH / 2, 330)
  ctx.font = '700 30px "Segoe UI", sans-serif'
  ctx.fillText('正式版中这里将保留给极端失败分支。', GAME_WIDTH / 2, 394)
  ctx.fillText(`得分 ${state.score}   最高连击 ${state.session.maxCombo}`, GAME_WIDTH / 2, 440)

  ctx.fillStyle = 'rgba(97,243,255,0.14)'
  ctx.beginPath()
  ctx.roundRect(RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 30)
  ctx.fill()
  ctx.strokeStyle = '#61f3ff'
  ctx.stroke()
  ctx.fillStyle = '#e8fdff'
  ctx.font = '900 36px "Segoe UI", sans-serif'
  ctx.fillText('重新发射', RESTART_BUTTON.x + 94, RESTART_BUTTON.y + 60)
  ctx.textAlign = 'left'
}

function drawFinale(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.font = '900 44px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('AI', GAME_WIDTH / 2, 264)

  ctx.fillStyle = '#61f3ff'
  ctx.font = '800 26px "Segoe UI", sans-serif'
  ctx.fillText('馆长授予称号', GAME_WIDTH / 2, 376)

  ctx.fillStyle = '#f7fdff'
  ctx.font = '900 72px "Segoe UI", sans-serif'
  ctx.fillText(profile.title, GAME_WIDTH / 2, 460)

  ctx.font = '700 30px "Segoe UI", sans-serif'
  ctx.fillText(profile.summary, GAME_WIDTH / 2, 536, 820)
  ctx.fillText(`总得分 ${state.score}   正确回答 ${state.session.correctCount}/9`, GAME_WIDTH / 2, 596)
  ctx.fillText(`最高连击 ${state.session.maxCombo}   失误 ${state.session.mistakes}`, GAME_WIDTH / 2, 638)

  ctx.fillStyle = 'rgba(97,243,255,0.14)'
  ctx.beginPath()
  ctx.roundRect(RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 30)
  ctx.fill()
  ctx.strokeStyle = '#61f3ff'
  ctx.stroke()
  ctx.fillStyle = '#e8fdff'
  ctx.font = '900 36px "Segoe UI", sans-serif'
  ctx.fillText('再来一局', RESTART_BUTTON.x + 100, RESTART_BUTTON.y + 60)
  ctx.textAlign = 'left'
}

export function renderGame(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  if (state.scene === 'menu') {
    drawMenu(ctx, state)
    return
  }

  if (state.scene === 'finale') {
    drawFinale(ctx, state)
    return
  }

  drawBackground(ctx, state)
  drawBoss(ctx, state)
  drawBullets(ctx, state)
  drawPlayer(ctx, state)
  drawPulses(ctx, state)
  drawHud(ctx, state)
  drawBanner(ctx, state)
  drawQuestionHold(ctx, state)

  if (state.scene === 'stage-clear') {
    drawStageClear(ctx)
  }

  if (state.scene === 'game-over') {
    drawGameOver(ctx, state)
  }
}
