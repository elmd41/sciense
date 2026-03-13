import { GAME_HEIGHT, GAME_WIDTH } from '../config'
import { getActiveStage, type GameRuntime } from '../runtime'
import { getBossThreatLabel, isBossEnraged } from '../bossPatterns'
import { DISPLAY_FONT, UI_FONT, withAlpha } from './shared'

function drawInterceptorBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const noseLift = Math.sin(state.clockMs / 640) * 5

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 980) * 0.04)

  ctx.fillStyle = '#121d2a'
  ctx.beginPath()
  ctx.moveTo(0, -126 + noseLift)
  ctx.lineTo(36, -78)
  ctx.lineTo(122, -12)
  ctx.lineTo(86, 18)
  ctx.lineTo(134, 94)
  ctx.lineTo(30, 56)
  ctx.lineTo(0, 122)
  ctx.lineTo(-30, 56)
  ctx.lineTo(-134, 94)
  ctx.lineTo(-86, 18)
  ctx.lineTo(-122, -12)
  ctx.lineTo(-36, -78)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(97,243,255,0.9)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#1e3446'
  ctx.beginPath()
  ctx.moveTo(0, -92)
  ctx.lineTo(24, -34)
  ctx.lineTo(0, 22)
  ctx.lineTo(-24, -34)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#61f3ff'
  ctx.beginPath()
  ctx.ellipse(0, -28, 18, 34, 0, 0, Math.PI * 2)
  ctx.fill()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = 'rgba(97,243,255,0.25)'
    ctx.beginPath()
    ctx.roundRect(side * 56 - 12, 40, 24, 56, 10)
    ctx.fill()

    ctx.fillStyle = isBossEnraged(state) ? 'rgba(255,193,107,0.95)' : 'rgba(97,243,255,0.8)'
    ctx.beginPath()
    ctx.moveTo(side * 56, 98)
    ctx.lineTo(side * 42, 138)
    ctx.lineTo(side * 18, 94)
    ctx.closePath()
    ctx.fill()
  })

  ctx.restore()
}

function drawBomberBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const wingPulse = isBossEnraged(state) ? Math.sin(state.clockMs / 180) * 8 : 0

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1100) * 0.05)

  ctx.fillStyle = '#171f2b'
  ctx.beginPath()
  ctx.moveTo(0, -118)
  ctx.lineTo(54, -76)
  ctx.lineTo(146, -20)
  ctx.lineTo(118, 18 + wingPulse)
  ctx.lineTo(154, 68)
  ctx.lineTo(66, 54)
  ctx.lineTo(44, 120)
  ctx.lineTo(0, 84)
  ctx.lineTo(-44, 120)
  ctx.lineTo(-66, 54)
  ctx.lineTo(-154, 68)
  ctx.lineTo(-118, 18 + wingPulse)
  ctx.lineTo(-146, -20)
  ctx.lineTo(-54, -76)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,193,107,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#2a3640'
  ctx.beginPath()
  ctx.roundRect(-34, -54, 68, 128, 22)
  ctx.fill()

  ctx.fillStyle = '#ffc16b'
  ctx.beginPath()
  ctx.ellipse(0, -8, 28, 24, 0, 0, Math.PI * 2)
  ctx.fill()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#222f39'
    ctx.beginPath()
    ctx.roundRect(side * 96 - 22, -26, 44, 96, 14)
    ctx.fill()

    ctx.fillStyle = isBossEnraged(state) ? 'rgba(255,138,94,0.95)' : 'rgba(255,193,107,0.72)'
    ctx.beginPath()
    ctx.moveTo(side * 96, 72)
    ctx.lineTo(side * 80, 116)
    ctx.lineTo(side * 54, 66)
    ctx.closePath()
    ctx.fill()
  })

  ctx.restore()
}

function drawTitanCarrierBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  const pulse = Math.sin(state.clockMs / 420) * 0.18

  ctx.save()
  ctx.rotate(Math.sin(state.clockMs / 1280) * 0.035)

  ctx.fillStyle = '#101924'
  ctx.beginPath()
  ctx.moveTo(0, -132)
  ctx.lineTo(44, -84)
  ctx.lineTo(148, -28)
  ctx.lineTo(112, 8)
  ctx.lineTo(160, 66)
  ctx.lineTo(82, 54)
  ctx.lineTo(38, 130)
  ctx.lineTo(0, 96)
  ctx.lineTo(-38, 130)
  ctx.lineTo(-82, 54)
  ctx.lineTo(-160, 66)
  ctx.lineTo(-112, 8)
  ctx.lineTo(-148, -28)
  ctx.lineTo(-44, -84)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(155,254,201,0.92)'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.fillStyle = '#1a2a36'
  ctx.beginPath()
  ctx.moveTo(0, -86)
  ctx.lineTo(30, -18)
  ctx.lineTo(0, 38)
  ctx.lineTo(-30, -18)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#9bfec9'
  ctx.beginPath()
  ctx.ellipse(0, -8, 34 + pulse * 14, 26, 0, 0, Math.PI * 2)
  ctx.fill()

  ;[-1, 1].forEach((side) => {
    ctx.fillStyle = '#182835'
    ctx.beginPath()
    ctx.roundRect(side * 78 - 18, 8, 36, 86, 12)
    ctx.fill()
  })

  if (isBossEnraged(state)) {
    ctx.strokeStyle = 'rgba(155,254,201,0.82)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-144, -10)
    ctx.lineTo(144, -10)
    ctx.moveTo(-108, 40)
    ctx.lineTo(108, 40)
    ctx.stroke()
  }

  ctx.restore()
}

export function drawBoss(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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

  ctx.strokeStyle = withAlpha(stage.accent, 0.72)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.ellipse(0, 8, r + 42, r * 0.7, 0, 0, Math.PI * 2)
  ctx.stroke()

  if (isBossEnraged(state)) {
    ctx.strokeStyle = 'rgba(255,193,107,0.82)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 10, r + 56, r * 0.84 + Math.sin(state.clockMs / 140) * 6, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (state.boss.telegraphMs > 0 && state.boss.telegraphTotalMs > 0) {
    const charge = 1 - state.boss.telegraphMs / state.boss.telegraphTotalMs
    ctx.strokeStyle = withAlpha(stage.accent, 0.35 + charge * 0.5)
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(0, 8, r + charge * 24, r * 0.52 + charge * 10, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (state.stageIndex === 0) {
    drawInterceptorBoss(ctx, state)
  } else if (state.stageIndex === 1) {
    drawBomberBoss(ctx, state)
  } else {
    drawTitanCarrierBoss(ctx, state)
  }

  if (state.questionIndex < stage.waves.length) {
    ctx.strokeStyle = 'rgba(255,193,107,0.78)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 12, r + 60 + Math.sin(state.clockMs / 160) * 4, r * 0.92, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

export function drawBossTelegraph(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  if (state.scene === 'menu' || state.scene === 'finale' || state.boss.telegraphMs <= 0) {
    return
  }

  const progress = 1 - state.boss.telegraphMs / Math.max(1, state.boss.telegraphTotalMs)
  const alpha = 0.14 + progress * 0.34
  const playerX = state.player.x
  const playerY = state.player.y
  const bossX = state.boss.x
  const bossY = state.boss.y

  if (state.boss.telegraphKind === 'gear-lock') {
    ctx.strokeStyle = `rgba(97, 243, 255, ${alpha})`
    ctx.lineWidth = 3 + progress * 2
    ;[-64, 0, 64].forEach((offset) => {
      ctx.beginPath()
      ctx.moveTo(bossX + offset * 0.35, bossY + 30)
      ctx.lineTo(playerX + offset * 0.2, playerY - 16)
      ctx.stroke()
    })
    return
  }

  if (state.boss.telegraphKind === 'forge-fan') {
    ctx.fillStyle = `rgba(255, 193, 107, ${alpha * 0.72})`
    ctx.beginPath()
    ctx.moveTo(bossX, bossY + 18)
    ctx.lineTo(bossX - 260, bossY + 320)
    ctx.lineTo(bossX + 260, bossY + 320)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = `rgba(255, 193, 107, ${alpha + 0.08})`
    ctx.lineWidth = 3
    ;[-78, 78].forEach((offset) => {
      ctx.beginPath()
      ctx.moveTo(bossX + offset, bossY + 12)
      ctx.lineTo(bossX + offset * 1.3, bossY + 300)
      ctx.stroke()
    })
    return
  }

  const lanes = [bossX - 280, bossX - 140, bossX, bossX + 140, bossX + 280]
  ctx.strokeStyle = `rgba(155, 254, 201, ${alpha + 0.04})`
  ctx.lineWidth = 5
  lanes.forEach((lane) => {
    ctx.beginPath()
    ctx.moveTo(lane, bossY - 18)
    ctx.lineTo(lane, GAME_HEIGHT - 90)
    ctx.stroke()
  })

  ctx.strokeStyle = `rgba(155, 254, 201, ${alpha * 0.9})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(bossX - 82, bossY + 4)
  ctx.lineTo(playerX - 46, playerY - 14)
  ctx.moveTo(bossX + 82, bossY + 4)
  ctx.lineTo(playerX + 46, playerY - 14)
  ctx.stroke()
}

export function drawPlayer(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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

export function drawBullets(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.bullets.forEach((bullet) => {
    const bossBulletColor =
      state.stageIndex === 0 ? '#7ce8ff' : state.stageIndex === 1 ? '#ffc16b' : '#9bfec9'
    if (bullet.owner === 'player') {
      ctx.fillStyle = bullet.damage >= 7 ? '#ffc16b' : '#61f3ff'
      ctx.beginPath()
      ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(97,243,255,0.34)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.5)
      ctx.lineTo(bullet.x - bullet.vx * 0.02, bullet.y - bullet.vy * 0.02)
      ctx.stroke()
      return
    }

    ctx.save()
    ctx.translate(bullet.x, bullet.y)
    ctx.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2)
    ctx.fillStyle = bossBulletColor

    if (bullet.shape === 'saw') {
      ctx.beginPath()
      for (let index = 0; index < 8; index += 1) {
        const angle = (Math.PI * 2 * index) / 8
        const radius = index % 2 === 0 ? bullet.r + 4 : bullet.r - 1
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        if (index === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      }
      ctx.closePath()
      ctx.fill()
    } else if (bullet.shape === 'ember') {
      ctx.beginPath()
      ctx.moveTo(0, -bullet.r - 4)
      ctx.lineTo(bullet.r * 0.8, bullet.r * 0.1)
      ctx.lineTo(0, bullet.r + 5)
      ctx.lineTo(-bullet.r * 0.8, bullet.r * 0.1)
      ctx.closePath()
      ctx.fill()
    } else if (bullet.shape === 'grid') {
      ctx.beginPath()
      ctx.roundRect(-bullet.r * 0.75, -bullet.r - 2, bullet.r * 1.5, bullet.r * 2.2, 6)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.roundRect(-bullet.r * 0.65, -bullet.r * 1.25, bullet.r * 1.3, bullet.r * 2.5, 8)
      ctx.fill()
    }

    ctx.restore()

    ctx.strokeStyle = withAlpha(bossBulletColor, bullet.damage >= 2 ? 0.54 : 0.28)
    ctx.lineWidth = bullet.damage >= 2 ? 3 : 2
    ctx.beginPath()
    ctx.moveTo(bullet.x, bullet.y + bullet.r * 1.6)
    ctx.lineTo(bullet.x - bullet.vx * 0.024, bullet.y - bullet.vy * 0.024)
    ctx.stroke()

    if (bullet.damage >= 2) {
      ctx.strokeStyle = withAlpha(bossBulletColor, 0.4)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(bullet.x, bullet.y, bullet.r + 7, 0, Math.PI * 2)
      ctx.stroke()
    }
  })
}

export function drawPulses(ctx: CanvasRenderingContext2D, state: GameRuntime) {
  state.pulses.forEach((pulse) => {
    ctx.strokeStyle = withAlpha(pulse.color, pulse.alpha)
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2)
    ctx.stroke()
  })
}

export function drawHud(ctx: CanvasRenderingContext2D, state: GameRuntime) {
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
  ctx.font = `700 22px ${DISPLAY_FONT}`
  ctx.fillText(state.aiMode === 'live' ? 'AI LIVE' : 'AI FALLBACK', 72, GAME_HEIGHT - 128)
  ctx.fillText(`QUESTION ${Math.min(state.questionIndex + 1, 3)}/3`, 72, 56)

  ctx.fillStyle = '#f2fbff'
  ctx.font = `600 24px ${UI_FONT}`
  ctx.fillText(state.hudMessage.text, 72, GAME_HEIGHT - 86, 470)

  ctx.fillStyle = '#ffc16b'
  ctx.font = `700 22px ${UI_FONT}`
  ctx.fillText('生命', GAME_WIDTH - 430, GAME_HEIGHT - 124)
  for (let index = 0; index < state.player.maxHp; index += 1) {
    ctx.fillStyle =
      index < state.player.hp ? '#ffc16b' : 'rgba(255, 193, 107, 0.18)'
    ctx.beginPath()
    ctx.roundRect(GAME_WIDTH - 360 + index * 36, GAME_HEIGHT - 142, 24, 24, 8)
    ctx.fill()
  }

  ctx.fillStyle = '#ffc16b'
  ctx.font = `700 22px ${UI_FONT}`
  ctx.fillText(
    `火力 ${['MK-I', 'MK-II', 'MK-III', 'MK-IV'][state.player.weaponLevel - 1] ?? 'MK-I'}`,
    GAME_WIDTH - 430,
    GAME_HEIGHT - 90,
  )
  ctx.fillText(`连击 ${state.session.combo}`, GAME_WIDTH - 430, GAME_HEIGHT - 56)
  ctx.fillStyle = 'rgba(215,251,255,0.66)'
  ctx.font = `700 14px ${DISPLAY_FONT}`
  ctx.fillText(
    state.tts.profile ? `VOICE ${state.tts.profile.voice}` : 'VOICE BROWSER',
    GAME_WIDTH - 430,
    GAME_HEIGHT - 28,
  )

  ctx.fillStyle = 'rgba(10, 22, 34, 0.92)'
  ctx.beginPath()
  ctx.roundRect(1020, 70, 400, 22, 11)
  ctx.fill()
  ctx.fillStyle = '#ffba6e'
  ctx.beginPath()
  ctx.roundRect(1020, 70, (state.boss.hp / state.boss.maxHp) * 400, 22, 11)
  ctx.fill()

  ctx.fillStyle = '#f7fdff'
  ctx.font = `700 24px ${UI_FONT}`
  ctx.fillText(stage.bossName, 1020, 56)

  ctx.fillStyle =
    state.boss.telegraphMs > 0 ? withAlpha(stage.accent, 0.92) : 'rgba(247,253,255,0.72)'
  ctx.font = `700 18px ${UI_FONT}`
  ctx.fillText(`威胁 ${getBossThreatLabel(state)}`, 1020, 102)
  if (isBossEnraged(state)) {
    ctx.fillStyle = '#ffc16b'
    ctx.font = `700 16px ${DISPLAY_FONT}`
    ctx.fillText('ENRAGED', 1328, 102)
  }

  ctx.fillStyle = '#61f3ff'
  ctx.font = `700 22px ${UI_FONT}`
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
  ctx.font = `600 20px ${UI_FONT}`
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
