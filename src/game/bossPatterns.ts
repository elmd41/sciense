import {
  addPulse,
  clamp,
  getActiveStage,
  lerp,
  type BossTelegraphKind,
  type GameRuntime,
} from './runtime'

function pushBossBullet(
  state: GameRuntime,
  x: number,
  y: number,
  angle: number,
  speed: number,
  damage = 1,
  radius = 11,
  shape: 'saw' | 'ember' | 'grid' | 'slug' = 'saw',
) {
  state.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: radius,
    damage,
    owner: 'boss',
    ttlMs: 5000,
    shape,
  })
}

export function isBossEnraged(state: GameRuntime) {
  return state.boss.enraged
}

export function getBossEnrageThreshold(state: GameRuntime) {
  if (state.stageIndex === 0) {
    return 0.45
  }
  if (state.stageIndex === 1) {
    return 0.52
  }
  return 0.62
}

function spawnGearSentinelPattern(state: GameRuntime) {
  const aimedAngle = Math.atan2(state.player.y - state.boss.y, state.player.x - state.boss.x)
  ;[-0.2, 0, 0.2].forEach((offset) => {
    pushBossBullet(state, state.boss.x, state.boss.y + 16, aimedAngle + offset, 290, 1, 10, 'saw')
  })
  pushBossBullet(state, state.boss.x, state.boss.y + 28, aimedAngle, 360, 1, 8, 'saw')

  if (isBossEnraged(state)) {
    ;[-0.58, 0.58].forEach((offset) => {
      pushBossBullet(state, state.boss.x, state.boss.y + 12, Math.PI / 2 + offset, 320, 2, 13, 'saw')
    })
  }
}

function spawnForgeLordPattern(state: GameRuntime) {
  const swing = Math.sin(state.clockMs / 420) * 0.36
  ;[-0.56, -0.3, -0.1, 0.1, 0.3, 0.56, ...(isBossEnraged(state) ? [-0.72, 0.72] : [])].forEach((offset) => {
    pushBossBullet(state, state.boss.x, state.boss.y + 22, Math.PI / 2 + swing + offset, 260, 1, 11, 'ember')
  })
  pushBossBullet(state, state.boss.x - 74, state.boss.y + 12, Math.PI / 2 - 0.14, 210, 2, 13, 'slug')
  pushBossBullet(state, state.boss.x + 74, state.boss.y + 12, Math.PI / 2 + 0.14, 210, 2, 13, 'slug')

  if (isBossEnraged(state)) {
    ;[-160, 0, 160].forEach((offset) => {
      pushBossBullet(state, state.boss.x + offset, state.boss.y + 38, Math.PI / 2, 240, 2, 16, 'slug')
    })
  }
}

function spawnTerminalTitanPattern(state: GameRuntime) {
  const aimedAngle = Math.atan2(state.player.y - state.boss.y, state.player.x - state.boss.x)

  const fanCount = isBossEnraged(state) ? 12 : 10
  for (let index = 0; index < fanCount; index += 1) {
    const angle = Math.PI / 2 - 0.84 + index * (1.68 / Math.max(1, fanCount - 1))
    pushBossBullet(state, state.boss.x, state.boss.y + 16, angle, 260 + index * 8, 1, 10, 'grid')
  }

  ;[-0.18, 0.18].forEach((offset, index) => {
    pushBossBullet(
      state,
      state.boss.x + (index === 0 ? -82 : 82),
      state.boss.y + 2,
      aimedAngle + offset,
      340,
      2,
      12,
      'grid',
    )
  })

  if (isBossEnraged(state)) {
    ;[-280, -140, 0, 140, 280].forEach((offset) => {
      pushBossBullet(state, state.boss.x + offset, state.boss.y + 34, Math.PI / 2, 310, 2, 14, 'grid')
    })
  }
}

function getBossTelegraphKind(state: GameRuntime): Exclude<BossTelegraphKind, null> {
  if (state.stageIndex === 0) {
    return 'gear-lock'
  }

  if (state.stageIndex === 1) {
    return 'forge-fan'
  }

  return 'titan-grid'
}

export function getBossTelegraphDuration(state: GameRuntime) {
  if (state.stageIndex === 0) {
    return 520
  }

  if (state.stageIndex === 1) {
    return isBossEnraged(state) ? 560 : 720
  }

  return isBossEnraged(state) ? 620 : 860
}

export function beginBossAttack(state: GameRuntime) {
  const duration = getBossTelegraphDuration(state)
  state.boss.telegraphKind = getBossTelegraphKind(state)
  state.boss.telegraphMs = duration
  state.boss.telegraphTotalMs = duration
}

export function updateBossMovement(state: GameRuntime, dt: number) {
  if (state.stageIndex === 0) {
    state.boss.x += state.boss.dir * (isBossEnraged(state) ? 148 : 96) * dt
    if (state.boss.x < 220 || state.boss.x > 1380) {
      state.boss.dir *= -1
      state.boss.x = clamp(state.boss.x, 220, 1380)
    }
    state.boss.y = lerp(
      state.boss.y,
      176 + Math.sin(state.clockMs / (isBossEnraged(state) ? 420 : 680)) * (isBossEnraged(state) ? 26 : 12),
      0.1,
    )
    return
  }

  if (state.stageIndex === 1) {
    state.boss.x += state.boss.dir * (isBossEnraged(state) ? 176 : 138) * dt
    if (state.boss.x < 220 || state.boss.x > 1380) {
      state.boss.dir *= -1
      state.boss.x = clamp(state.boss.x, 220, 1380)
    }
    state.boss.y = 176 + Math.sin(state.clockMs / (isBossEnraged(state) ? 300 : 440)) * (isBossEnraged(state) ? 48 : 34)
    return
  }

  const targetX = 800 + Math.sin(state.clockMs / (isBossEnraged(state) ? 520 : 780)) * (isBossEnraged(state) ? 320 : 260)
  const targetY = 172 + Math.cos(state.clockMs / (isBossEnraged(state) ? 300 : 420)) * (isBossEnraged(state) ? 58 : 42)
  state.boss.x = lerp(state.boss.x, targetX, isBossEnraged(state) ? 0.08 : 0.055)
  state.boss.y = lerp(state.boss.y, targetY, isBossEnraged(state) ? 0.11 : 0.08)
}

export function getBossFireCooldown(state: GameRuntime) {
  if (state.stageIndex === 0) {
    return isBossEnraged(state) ? 650 : 920
  }

  if (state.stageIndex === 1) {
    return isBossEnraged(state) ? 560 : 760
  }

  return isBossEnraged(state) ? 470 : 660
}

export function getBossThreatLabel(state: GameRuntime) {
  switch (state.boss.telegraphKind) {
    case 'gear-lock':
      return isBossEnraged(state) ? '齿刃交叉锁定' : '锁定三连射'
    case 'forge-fan':
      return isBossEnraged(state) ? '熔炉火浪坠压' : '熔炉扇面压制'
    case 'titan-grid':
      return isBossEnraged(state) ? '终端格墙封路' : '终端格网齐射'
    default:
      return state.stageIndex === 0 ? '哨兵点射' : state.stageIndex === 1 ? '铸炉喷射' : '主脑矩阵'
  }
}

export function spawnBossPattern(state: GameRuntime) {
  const stage = getActiveStage(state)
  addPulse(state, state.boss.x, state.boss.y, stage.accent, 78)

  if (state.stageIndex === 0) {
    spawnGearSentinelPattern(state)
    return
  }

  if (state.stageIndex === 1) {
    spawnForgeLordPattern(state)
    return
  }

  spawnTerminalTitanPattern(state)
}
