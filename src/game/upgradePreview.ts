import {
  GAME_HEIGHT,
  GAME_WIDTH,
  OVERDRIVE_DURATION_MS,
  STAGE_QUESTION_COUNT,
} from './config'
import { fireHunterMissiles, firePlayerBurst, fireWingmanBurst } from './playerCombat'
import {
  BASE_PLAYER_HP,
  BASE_PLAYER_MAX_HP,
  createPlayerBuildState,
} from './playerBuild'
import {
  createRuntime,
  startBossPhase,
  startStage,
  type Bullet,
  type GameRuntime,
  type Pulse,
  type Star,
} from './runtime'
import {
  drawBoss,
  drawBullets,
  drawPlayer,
  drawPulses,
  drawWingmanBeams,
} from './rendering/combat'
import { UI_FONT, drawBackground, withAlpha } from './rendering/shared'
import type { UpgradeCardId } from './upgrades'

const PREVIEW_VIEWPORT = {
  x: 248,
  y: 76,
  width: 1104,
  height: 744,
}

const PREVIEW_STAGE_INDEX_BY_CARD: Record<UpgradeCardId, number> = {
  'projectile-count': 0,
  wingman: 0,
  'max-hp': 0,
  'full-repair': 0,
  overdrive: 1,
  'fire-rate': 0,
  damage: 1,
  'hunter-missile': 2,
}

const PREVIEW_CYCLE_MS: Record<UpgradeCardId, number> = {
  'projectile-count': 1800,
  wingman: 2400,
  'max-hp': 2200,
  'full-repair': 2200,
  overdrive: 1800,
  'fire-rate': 1600,
  damage: 1900,
  'hunter-missile': 2200,
}

export interface UpgradePreviewScene {
  cardId: UpgradeCardId
  cycleMs: number
  runtime: GameRuntime
  baseStars: Star[]
  baseBossMaxHp: number
}

export function createUpgradePreviewScene(cardId: UpgradeCardId): UpgradePreviewScene {
  const stageIndex = PREVIEW_STAGE_INDEX_BY_CARD[cardId]
  const runtime = createRuntime()
  startStage(runtime, stageIndex, true)
  startBossPhase(runtime)
  runtime.scene = 'battle'
  runtime.stageIntroMs = 0
  runtime.questionGateIndex = STAGE_QUESTION_COUNT
  runtime.questionTriggerPending = false
  runtime.questionPaused = false
  runtime.questionLoading = false
  runtime.bannerTimerMs = 0
  runtime.hudMessage.ttlMs = 0
  runtime.redeployMs = 0
  runtime.bossDialogue.visible = false
  runtime.bossDialogue.text = ''
  runtime.bossDialogue.ttlMs = 0
  runtime.bossDialogue.maxTtlMs = 0
  runtime.bossDialogue.kind = null

  return {
    cardId,
    cycleMs: PREVIEW_CYCLE_MS[cardId],
    runtime,
    baseStars: runtime.stars.map((star) => ({ ...star })),
    baseBossMaxHp: runtime.boss.maxHp,
  }
}

export function renderUpgradePreviewFrame(
  ctx: CanvasRenderingContext2D,
  scene: UpgradePreviewScene,
  elapsedMs: number,
) {
  resetPreviewRuntime(scene, elapsedMs)
  const phaseMs = getLoopPhase(elapsedMs, scene.cycleMs)
  applyPreviewVariant(scene, phaseMs)
  drawPreviewScene(ctx, scene, phaseMs)
}

function getLoopPhase(elapsedMs: number, cycleMs: number) {
  const phase = elapsedMs % cycleMs
  return phase < 0 ? phase + cycleMs : phase
}

function getLoopAge(phaseMs: number, eventAtMs: number, cycleMs: number) {
  const ageMs = phaseMs - eventAtMs
  return ageMs >= 0 ? ageMs : ageMs + cycleMs
}

function getPingPongProgress(phaseMs: number, cycleMs: number) {
  const progress = phaseMs / cycleMs
  return 0.5 - Math.cos(progress * Math.PI * 2) * 0.5
}

function resetPreviewRuntime(scene: UpgradePreviewScene, elapsedMs: number) {
  const { runtime } = scene
  runtime.scene = 'battle'
  runtime.clockMs = elapsedMs
  runtime.stageElapsedMs = elapsedMs
  runtime.stageIntroMs = 0
  runtime.questionGateIndex = STAGE_QUESTION_COUNT
  runtime.questionTriggerPending = false
  runtime.questionPaused = false
  runtime.questionLoading = false
  runtime.questionReason = null
  runtime.bannerTimerMs = 0
  runtime.stageBanner = ''
  runtime.hudMessage.ttlMs = 0
  runtime.hudMessage.text = ''
  runtime.redeployMs = 0
  runtime.impactFlashMs = 0
  runtime.impactFlashColor = '#61f3ff'
  runtime.cameraShakeMs = 0
  runtime.cameraShakePower = 0
  runtime.bossDialogue.visible = false
  runtime.bossDialogue.text = ''
  runtime.bossDialogue.ttlMs = 0
  runtime.bossDialogue.maxTtlMs = 0
  runtime.bossDialogue.kind = null

  animateStars(runtime.stars, scene.baseStars, elapsedMs)

  runtime.bullets = []
  runtime.wingmanBeams = []
  runtime.bossHazards = []
  runtime.enemyDrones = []
  runtime.lightningTargets = []
  runtime.pulses = []

  runtime.player.x = GAME_WIDTH / 2 + Math.sin(elapsedMs / 940) * 26
  runtime.player.targetX = runtime.player.x
  runtime.player.y = 722 + Math.cos(elapsedMs / 1180) * 8
  runtime.player.targetY = runtime.player.y
  runtime.player.hp = BASE_PLAYER_HP
  runtime.player.maxHp = BASE_PLAYER_MAX_HP
  runtime.player.build = createPlayerBuildState()
  runtime.player.overdriveMs = 0
  runtime.player.fireCooldownMs = 0
  runtime.player.wingmanFireCooldownMs = 0
  runtime.player.missileCooldownMs = 0
  runtime.player.hitFlashMs = 0
  runtime.player.invulnerableMs = 0
  runtime.player.facing = Math.sin(elapsedMs / 720) >= 0 ? 1 : -1

  runtime.boss.x = GAME_WIDTH / 2 + Math.sin(elapsedMs / 1680) * 18
  runtime.boss.y = 198
  runtime.boss.hp = scene.baseBossMaxHp
  runtime.boss.maxHp = scene.baseBossMaxHp
  runtime.boss.phase = 'base'
  runtime.boss.attackCycle = 0
  runtime.boss.dir = 1
  runtime.boss.fireCooldownMs = 999999
  runtime.boss.hitFlashMs = 0
  runtime.boss.telegraphKind = null
  runtime.boss.telegraphMs = 0
  runtime.boss.telegraphTotalMs = 0
  runtime.boss.telegraphTargetX = null
  runtime.boss.telegraphTargetY = null
  runtime.boss.telegraphMarkers = []
  runtime.boss.phasePauseMs = 0
  runtime.boss.pendingPhaseBreak = null
  runtime.boss.phaseOverflowDamage = 0
  runtime.boss.patternBag = []
  runtime.boss.lastPattern = null
  runtime.boss.openingTauntPlayed = true
}

function animateStars(targetStars: Star[], baseStars: Star[], elapsedMs: number) {
  targetStars.forEach((star, index) => {
    const baseStar = baseStars[index]
    if (!baseStar) {
      return
    }

    star.x = baseStar.x
    star.y = ((baseStar.y + elapsedMs * baseStar.speed * 0.016) % (GAME_HEIGHT + 120)) - 60
    star.size = baseStar.size
    star.speed = baseStar.speed
    star.alpha = baseStar.alpha
  })
}

function applyPreviewVariant(scene: UpgradePreviewScene, phaseMs: number) {
  const { runtime, cardId, cycleMs, baseBossMaxHp } = scene

  switch (cardId) {
    case 'projectile-count':
      runtime.player.build.projectileCount = 3
      addPlayerBurstSequence(runtime, phaseMs, cycleMs, [180, 800, 1420], 820)
      if (hasRecentImpact(phaseMs, cycleMs, [180, 800, 1420], 760, 150)) {
        runtime.boss.hitFlashMs = 140
        runtime.boss.hp = baseBossMaxHp - 18
      }
      break
    case 'wingman':
      runtime.player.build.projectileCount = 1
      runtime.player.build.wingmanCount = 1
      addPlayerBurstSequence(runtime, phaseMs, cycleMs, [320, 1560], 700)
      addWingmanBeamSequence(runtime, phaseMs, cycleMs, [900], 320)
      if (hasRecentImpact(phaseMs, cycleMs, [900], 140, 260)) {
        runtime.boss.hitFlashMs = 180
        runtime.boss.hp = baseBossMaxHp - 22
      }
      break
    case 'max-hp': {
      const progress = getPingPongProgress(phaseMs, cycleMs)
      runtime.player.maxHp = 5 + Math.round(progress * 5)
      runtime.player.hp = 3
      if (progress > 0.45) {
        addPulseAtProgress(runtime, progress, '#ffd36c', 52, 116)
      }
      break
    }
    case 'full-repair': {
      const progress = getPingPongProgress(phaseMs, cycleMs)
      runtime.player.maxHp = 10
      runtime.player.hp = 2 + Math.round(progress * 8)
      runtime.player.hitFlashMs = progress > 0.55 ? 120 : 0
      runtime.player.invulnerableMs = progress > 0.68 ? 180 : 0
      addPulseAtProgress(runtime, progress, '#8af4d0', 56, 132)
      break
    }
    case 'overdrive':
      runtime.player.build.projectileCount = 3
      runtime.player.overdriveMs = Math.max(1, OVERDRIVE_DURATION_MS - phaseMs)
      addPlayerBurstSequence(runtime, phaseMs, cycleMs, [120, 360, 600, 840, 1080, 1320, 1560], 620)
      addWingmanBeamSequence(runtime, phaseMs, cycleMs, [900], 320)
      if (hasRecentImpact(phaseMs, cycleMs, [900], 120, 260)) {
        runtime.boss.hitFlashMs = 180
        runtime.boss.hp = baseBossMaxHp - 28
      }
      break
    case 'fire-rate':
      runtime.player.build.projectileCount = 2
      runtime.player.build.fireRateLevel = 3
      addPlayerBurstSequence(runtime, phaseMs, cycleMs, [120, 320, 520, 720, 920, 1120, 1320], 760)
      if (hasRecentImpact(phaseMs, cycleMs, [120, 320, 520, 720, 920, 1120, 1320], 720, 140)) {
        runtime.boss.hitFlashMs = 120
      }
      break
    case 'damage':
      runtime.player.build.damageLevel = 2
      addPlayerBurstSequence(runtime, phaseMs, cycleMs, [180, 1120], 880)
      if (hasRecentImpact(phaseMs, cycleMs, [180, 1120], 780, 180)) {
        runtime.boss.hitFlashMs = 220
        runtime.boss.hp = baseBossMaxHp - 42
      }
      break
    case 'hunter-missile':
      runtime.player.build.missileLevel = 2
      addHunterMissileSequence(runtime, phaseMs, cycleMs, [360, 1320], 980)
      if (hasRecentImpact(phaseMs, cycleMs, [360, 1320], 620, 220)) {
        runtime.boss.hitFlashMs = 200
        runtime.boss.hp = baseBossMaxHp - 30
      }
      break
  }
}

function addPlayerBurstSequence(
  runtime: GameRuntime,
  phaseMs: number,
  cycleMs: number,
  burstTimesMs: number[],
  visibleForMs: number,
) {
  burstTimesMs.forEach((burstTimeMs) => {
    const ageMs = getLoopAge(phaseMs, burstTimeMs, cycleMs)
    if (ageMs > visibleForMs) {
      return
    }

    const startIndex = runtime.bullets.length
    firePlayerBurst(runtime)
    advancePlayerProjectiles(runtime.bullets.slice(startIndex), ageMs)
  })

  runtime.bullets = runtime.bullets.filter((bullet) => isPreviewBulletVisible(bullet))
}

function addWingmanBeamSequence(
  runtime: GameRuntime,
  phaseMs: number,
  cycleMs: number,
  beamTimesMs: number[],
  visibleForMs: number,
) {
  beamTimesMs.forEach((beamTimeMs) => {
    const ageMs = getLoopAge(phaseMs, beamTimeMs, cycleMs)
    if (ageMs > visibleForMs) {
      return
    }

    const startIndex = runtime.wingmanBeams.length
    fireWingmanBurst(runtime, true) // silent mode for preview
    runtime.wingmanBeams.slice(startIndex).forEach((beam) => {
      beam.ttlMs = Math.max(1, beam.maxTtlMs - ageMs)
    })
  })
}

function addHunterMissileSequence(
  runtime: GameRuntime,
  phaseMs: number,
  cycleMs: number,
  launchTimesMs: number[],
  visibleForMs: number,
) {
  launchTimesMs.forEach((launchTimeMs) => {
    const ageMs = getLoopAge(phaseMs, launchTimeMs, cycleMs)
    if (ageMs > visibleForMs) {
      return
    }

    const startIndex = runtime.bullets.length
    fireHunterMissiles(runtime, {
      x: runtime.boss.x,
      y: runtime.boss.y + 18,
    }, true) // silent mode for preview
    advancePlayerProjectiles(runtime.bullets.slice(startIndex), ageMs)
  })

  runtime.bullets = runtime.bullets.filter((bullet) => isPreviewBulletVisible(bullet))
}

function addPulseAtProgress(
  runtime: GameRuntime,
  progress: number,
  color: string,
  baseRadius: number,
  growthRadius: number,
) {
  const ageMs = progress * 720
  pushPulseFrame(runtime, ageMs, color, baseRadius + growthRadius * progress)
}

function pushPulseFrame(
  runtime: GameRuntime,
  ageMs: number,
  color: string,
  targetRadius: number,
) {
  const progress = ageMs / 760
  const radius = 34 + progress * targetRadius
  const alpha = Math.max(0.06, 0.82 - progress * 0.66)
  const pulse: Pulse = {
    x: runtime.player.x,
    y: runtime.player.y,
    radius,
    growth: 0,
    alpha,
    color,
  }

  runtime.pulses.push(pulse)
}

function advancePlayerProjectiles(projectiles: Bullet[], ageMs: number) {
  projectiles.forEach((bullet) => {
    bullet.x += bullet.vx * (ageMs / 1000)
    bullet.y += bullet.vy * (ageMs / 1000)
    bullet.ttlMs = Math.max(0, bullet.ttlMs - ageMs)
  })
}

function isPreviewBulletVisible(bullet: Bullet) {
  return (
    bullet.ttlMs > 0 &&
    bullet.x >= -120 &&
    bullet.x <= GAME_WIDTH + 120 &&
    bullet.y >= -120 &&
    bullet.y <= GAME_HEIGHT + 120
  )
}

function hasRecentImpact(
  phaseMs: number,
  cycleMs: number,
  eventTimesMs: number[],
  impactDelayMs: number,
  impactWindowMs: number,
) {
  return eventTimesMs.some((eventTimeMs) => {
    const ageMs = getLoopAge(phaseMs, eventTimeMs, cycleMs)
    return ageMs >= impactDelayMs && ageMs <= impactDelayMs + impactWindowMs
  })
}

function drawPreviewScene(
  ctx: CanvasRenderingContext2D,
  scene: UpgradePreviewScene,
  phaseMs: number,
) {
  const { runtime, cardId } = scene
  const scaleX = ctx.canvas.width / PREVIEW_VIEWPORT.width
  const scaleY = ctx.canvas.height / PREVIEW_VIEWPORT.height

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.setTransform(
    scaleX,
    0,
    0,
    scaleY,
    -PREVIEW_VIEWPORT.x * scaleX,
    -PREVIEW_VIEWPORT.y * scaleY,
  )

  drawBackground(ctx, runtime)

  if (cardId !== 'max-hp' && cardId !== 'full-repair') {
    drawBoss(ctx, runtime)
  }

  drawBullets(ctx, runtime)
  drawWingmanBeams(ctx, runtime)
  drawPlayer(ctx, runtime)
  drawPulses(ctx, runtime)
  drawPreviewOverlay(ctx, scene, phaseMs)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

function drawPreviewOverlay(
  ctx: CanvasRenderingContext2D,
  scene: UpgradePreviewScene,
  phaseMs: number,
) {
  switch (scene.cardId) {
    case 'max-hp':
      drawMaxHpOverlay(ctx, phaseMs, scene.cycleMs)
      break
    case 'full-repair':
      drawRepairOverlay(ctx, phaseMs, scene.cycleMs)
      break
    case 'damage':
      drawBossBarOverlay(ctx, scene.runtime, '#ffc16b')
      break
    case 'wingman':
      drawBossBarOverlay(ctx, scene.runtime, '#61f3ff')
      break
    case 'hunter-missile':
      drawBossBarOverlay(ctx, scene.runtime, '#b57cff')
      break
    default:
      break
  }
}

function drawMaxHpOverlay(
  ctx: CanvasRenderingContext2D,
  phaseMs: number,
  cycleMs: number,
) {
  const progress = getPingPongProgress(phaseMs, cycleMs)
  const barWidth = 208 + progress * 110
  const maxHp = 5 + Math.round(progress * 5)
  drawPlayerHpBar(ctx, 332, 172, barWidth, 3, maxHp, '#ffd36c')
}

function drawRepairOverlay(
  ctx: CanvasRenderingContext2D,
  phaseMs: number,
  cycleMs: number,
) {
  const progress = getPingPongProgress(phaseMs, cycleMs)
  const hp = 2 + Math.round(progress * 8)
  drawPlayerHpBar(ctx, 320, 172, 320, hp, 10, '#8af4d0')
}

function drawBossBarOverlay(
  ctx: CanvasRenderingContext2D,
  runtime: GameRuntime,
  accent: string,
) {
  const x = 948
  const y = 144
  const width = 236
  const height = 14
  const hpRatio = runtime.boss.hp / Math.max(1, runtime.boss.maxHp)

  ctx.fillStyle = 'rgba(6, 16, 28, 0.88)'
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 7)
  ctx.fill()

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(x, y, width * hpRatio, height, 7)
  ctx.fill()
}

function drawPlayerHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  hp: number,
  maxHp: number,
  accent: string,
) {
  const height = 18
  const hpRatio = hp / Math.max(1, maxHp)

  ctx.fillStyle = 'rgba(6, 16, 28, 0.84)'
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 9)
  ctx.fill()

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(x, y, width * hpRatio, height, 9)
  ctx.fill()

  ctx.strokeStyle = withAlpha(accent, 0.56)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 9)
  ctx.stroke()

  ctx.fillStyle = '#f5fbff'
  ctx.font = `700 16px ${UI_FONT}`
  ctx.fillText(`${hp} / ${maxHp}`, x, y - 10)
}
