import { OVERDRIVE_DURATION_MS } from './config'
import {
  highlightHudStat,
  pushFloatingLabel,
  showRewardToast,
  spawnPlayerBurst,
} from './battleFeedback'
import { triggerImpactEffect } from './feedback'
import {
  BASE_PLAYER_MAX_HP,
  MAX_DAMAGE_LEVEL,
  MAX_FIRE_RATE_LEVEL,
  MAX_MISSILE_LEVEL,
  MAX_PLAYER_HP,
  MAX_PROJECTILE_COUNT,
  MAX_WINGMAN_COUNT,
  getMainFireCooldownMs,
  getMainFireDamage,
  getWingmanBeamDamage,
  type PlayerBuildState,
} from './playerBuild'
import { PLAYER_ACCENT } from './playerPalette'
import { addPulse, clamp, pushHudMessage, type GameRuntime } from './runtime'

export type UpgradeCardId =
  | 'projectile-count'
  | 'wingman'
  | 'max-hp'
  | 'full-repair'
  | 'overdrive'
  | 'fire-rate'
  | 'damage'
  | 'hunter-missile'

export interface UpgradeCardDefinition {
  id: UpgradeCardId
  title: string
  description: string
  kindLabel: '永久' | '临时'
  weight: number
  maxStacks?: number
}

export interface UpgradeOfferCard {
  offerId: string
  id: UpgradeCardId
  title: string
  description: string
  kindLabel: '永久' | '临时'
  currentValue: string
  stackLabel: string
  weight: number
}

const UPGRADE_DEFINITIONS: Record<UpgradeCardId, UpgradeCardDefinition> = {
  'projectile-count': {
    id: 'projectile-count',
    title: '弹幕扩容',
    description: '主炮齐射 +1 发，永久提升正面压制力。',
    kindLabel: '永久',
    weight: 1,
    maxStacks: MAX_PROJECTILE_COUNT,
  },
  wingman: {
    id: 'wingman',
    title: '激光伴飞',
    description: '新增 1 架激光伴飞，定时锁定并精准打出激光。',
    kindLabel: '永久',
    weight: 1,
    maxStacks: MAX_WINGMAN_COUNT,
  },
  'max-hp': {
    id: 'max-hp',
    title: '生命上限 +5',
    description: '生命上限 +5，并同步恢复 5 点生命，不超过新的生命上限。',
    kindLabel: '永久',
    weight: 1,
  },
  'full-repair': {
    id: 'full-repair',
    title: '完全修复',
    description: '当前生命直接回满到生命上限。',
    kindLabel: '临时',
    weight: 1,
  },
  overdrive: {
    id: 'overdrive',
    title: '5 秒超载',
    description: '5 秒内主炮额外 +2 发，并增加 2 架临时伴飞。',
    kindLabel: '临时',
    weight: 1,
  },
  'fire-rate': {
    id: 'fire-rate',
    title: '速射核心',
    description: '主炮冷却 -24ms，最多叠加到 3 层。',
    kindLabel: '永久',
    weight: 1,
    maxStacks: MAX_FIRE_RATE_LEVEL,
  },
  damage: {
    id: 'damage',
    title: '聚能弹头',
    description: '主炮与伴飞伤害 +1，最多叠加到 3 层。',
    kindLabel: '永久',
    weight: 1,
    maxStacks: MAX_DAMAGE_LEVEL,
  },
  'hunter-missile': {
    id: 'hunter-missile',
    title: '追猎导弹',
    description: '自动锁定最近威胁发射追踪导弹，最多叠加到 2 层。',
    kindLabel: '永久',
    weight: 1,
    maxStacks: MAX_MISSILE_LEVEL,
  },
}

const OFFER_ORDER: UpgradeCardId[] = [
  'projectile-count',
  'wingman',
  'max-hp',
  'full-repair',
  'overdrive',
  'fire-rate',
  'damage',
  'hunter-missile',
]

const FALLBACK_FILL_ORDER: UpgradeCardId[] = ['overdrive', 'full-repair']

function getPlayerBuild(runtime: GameRuntime): PlayerBuildState {
  return runtime.player.build
}

function drawUniqueCards(candidateIds: UpgradeCardId[], count: number) {
  const pool = candidateIds.slice()
  const result: UpgradeCardId[] = []

  while (pool.length > 0 && result.length < count) {
    const index = Math.floor(Math.random() * pool.length)
    const [selected] = pool.splice(index, 1)
    if (selected) {
      result.push(selected)
    }
  }

  return result
}

function isCardAvailable(runtime: GameRuntime, cardId: UpgradeCardId) {
  const build = getPlayerBuild(runtime)

  switch (cardId) {
    case 'projectile-count':
      return build.projectileCount < MAX_PROJECTILE_COUNT
    case 'wingman':
      return build.wingmanCount < MAX_WINGMAN_COUNT
    case 'max-hp':
      return runtime.player.maxHp < MAX_PLAYER_HP
    case 'full-repair':
      return runtime.player.hp < runtime.player.maxHp
    case 'overdrive':
      return true
    case 'fire-rate':
      return build.fireRateLevel < MAX_FIRE_RATE_LEVEL
    case 'damage':
      return build.damageLevel < MAX_DAMAGE_LEVEL
    case 'hunter-missile':
      return build.missileLevel < MAX_MISSILE_LEVEL
  }
}

function getCardCurrentValue(runtime: GameRuntime, cardId: UpgradeCardId) {
  const build = getPlayerBuild(runtime)

  switch (cardId) {
    case 'projectile-count':
      return `当前主炮 x${build.projectileCount}`
    case 'wingman':
      return `当前伴飞 x${build.wingmanCount}`
    case 'max-hp':
      return `当前生命 ${runtime.player.hp}/${runtime.player.maxHp}`
    case 'full-repair':
      return `当前生命 ${runtime.player.hp}/${runtime.player.maxHp}`
    case 'overdrive':
      return `临时爆发 ${Math.round(OVERDRIVE_DURATION_MS / 1000)}s`
    case 'fire-rate':
      return `主炮冷却 ${getMainFireCooldownMs(build)}ms`
    case 'damage':
      return build.wingmanCount > 0
        ? `主炮伤害 ${getMainFireDamage(build)} · 伴飞激光 ${getWingmanBeamDamage(build)}`
        : `主炮伤害 ${getMainFireDamage(build)} · 伴飞未解锁`
    case 'hunter-missile':
      return build.missileLevel > 0 ? `导弹齐射 x${build.missileLevel}` : '导弹模块未解锁'
  }
}

function getCardStackLabel(runtime: GameRuntime, cardId: UpgradeCardId) {
  const build = getPlayerBuild(runtime)

  switch (cardId) {
    case 'projectile-count':
      return `${build.projectileCount}/${MAX_PROJECTILE_COUNT}`
    case 'wingman':
      return `${build.wingmanCount}/${MAX_WINGMAN_COUNT}`
    case 'max-hp':
      return `${runtime.player.maxHp}/${MAX_PLAYER_HP}`
    case 'full-repair':
      return `${runtime.player.hp}/${runtime.player.maxHp}`
    case 'overdrive':
      return '5 秒爆发'
    case 'fire-rate':
      return `${build.fireRateLevel}/${MAX_FIRE_RATE_LEVEL}`
    case 'damage':
      return `${build.damageLevel}/${MAX_DAMAGE_LEVEL}`
    case 'hunter-missile':
      return `${build.missileLevel}/${MAX_MISSILE_LEVEL}`
  }
}

function toOfferCard(runtime: GameRuntime, cardId: UpgradeCardId, index: number): UpgradeOfferCard {
  const definition = UPGRADE_DEFINITIONS[cardId]

  return {
    offerId: `${cardId}-${index}`,
    id: definition.id,
    title: definition.title,
    description: definition.description,
    kindLabel: definition.kindLabel,
    currentValue: getCardCurrentValue(runtime, cardId),
    stackLabel: getCardStackLabel(runtime, cardId),
    weight: definition.weight,
  }
}

function fillOfferWithFallbacks(runtime: GameRuntime, selectedCards: UpgradeCardId[]) {
  let fallbackIndex = 0

  while (selectedCards.length < 3) {
    const fallbackCard = FALLBACK_FILL_ORDER[fallbackIndex % FALLBACK_FILL_ORDER.length]
    fallbackIndex += 1
    if (!fallbackCard) {
      break
    }
    if (fallbackCard === 'full-repair' && runtime.player.hp >= runtime.player.maxHp) {
      continue
    }
    selectedCards.push(fallbackCard)
  }
}

export function buildUpgradeOffer(runtime: GameRuntime, sourceQuestionId: string) {
  const availableCards = OFFER_ORDER.filter((cardId) => isCardAvailable(runtime, cardId))
  const selectedCards = drawUniqueCards(availableCards, 3)

  fillOfferWithFallbacks(runtime, selectedCards)

  return selectedCards.slice(0, 3).map((cardId, index) => {
    const card = toOfferCard(runtime, cardId, index)
    return {
      ...card,
      offerId: `${sourceQuestionId}-${card.offerId}`,
    }
  })
}

export function applyUpgradeCard(runtime: GameRuntime, cardId: UpgradeCardId) {
  const build = runtime.player.build
  const previousHp = runtime.player.hp
  const previousMaxHp = runtime.player.maxHp
  const previousProjectileCount = build.projectileCount
  const previousWingmanCount = build.wingmanCount
  const previousOverdriveMs = runtime.player.overdriveMs
  const previousMissileLevel = build.missileLevel
  let bannerText = '强化完成'
  let hudText = '强化已接入机体。'
  let pulseColor = PLAYER_ACCENT
  let pulseRadius = 64
  let rewardSubtitle = '战斗模块已切换至新配置'

  switch (cardId) {
    case 'projectile-count':
      build.projectileCount = clamp(build.projectileCount + 1, 1, MAX_PROJECTILE_COUNT)
      bannerText = '弹幕扩容'
      hudText = `主炮齐射提升至 x${build.projectileCount}`
      rewardSubtitle = `主炮齐射扩展到 x${build.projectileCount}`
      break
    case 'wingman':
      build.wingmanCount = clamp(build.wingmanCount + 1, 0, MAX_WINGMAN_COUNT)
      bannerText = '伴飞入列'
      hudText = `激光伴飞增加至 ${build.wingmanCount} 架`
      rewardSubtitle = `伴飞编队扩展到 ${build.wingmanCount} 架`
      break
    case 'max-hp':
      runtime.player.maxHp = clamp(runtime.player.maxHp + 5, BASE_PLAYER_MAX_HP, MAX_PLAYER_HP)
      runtime.player.hp = clamp(runtime.player.hp + 5, 1, runtime.player.maxHp)
      bannerText = '生命上限提升'
      hudText = `生命上限与生命同步 +5，当前 ${runtime.player.hp}/${runtime.player.maxHp}`
      pulseColor = '#ffd36c'
      pulseRadius = 72
      rewardSubtitle = `生命上限提升至 ${runtime.player.maxHp}，生命恢复到 ${runtime.player.hp}`
      break
    case 'full-repair':
      runtime.player.hp = runtime.player.maxHp
      bannerText = '完全修复'
      hudText = `舰体回满至 ${runtime.player.maxHp}/${runtime.player.maxHp}`
      pulseColor = '#8af4d0'
      pulseRadius = 78
      rewardSubtitle = '舰体装甲已完全回满'
      break
    case 'overdrive':
      runtime.player.overdriveMs = Math.max(runtime.player.overdriveMs, OVERDRIVE_DURATION_MS)
      bannerText = '超载启动'
      hudText = `${Math.round(OVERDRIVE_DURATION_MS / 1000)} 秒超载火力上线`
      pulseColor = '#ffc16b'
      pulseRadius = 90
      rewardSubtitle = '临时主炮与伴飞全部过载'
      break
    case 'fire-rate':
      build.fireRateLevel = clamp(build.fireRateLevel + 1, 0, MAX_FIRE_RATE_LEVEL)
      runtime.player.fireCooldownMs = Math.min(runtime.player.fireCooldownMs, getMainFireCooldownMs(build))
      bannerText = '速射核心'
      hudText = `主炮冷却降至 ${getMainFireCooldownMs(build)}ms`
      rewardSubtitle = `主炮冷却降低到 ${getMainFireCooldownMs(build)}ms`
      break
    case 'damage':
      build.damageLevel = clamp(build.damageLevel + 1, 0, MAX_DAMAGE_LEVEL)
      bannerText = '聚能弹头'
      hudText = `主炮伤害提升至 ${getMainFireDamage(build)}`
      rewardSubtitle = `主炮 ${getMainFireDamage(build)} · 伴飞激光 ${getWingmanBeamDamage(build)}`
      break
    case 'hunter-missile':
      build.missileLevel = clamp(build.missileLevel + 1, 0, MAX_MISSILE_LEVEL)
      runtime.player.missileCooldownMs = Math.min(runtime.player.missileCooldownMs, 480)
      bannerText = '追猎导弹'
      hudText = `追踪导弹提升到 x${build.missileLevel}`
      rewardSubtitle = `自动追踪导弹提升到 x${build.missileLevel}`
      break
  }

  runtime.stageBanner = bannerText
  runtime.bannerTimerMs = 1800
  pushHudMessage(runtime, hudText, 'supportive', 2600)
  addPulse(runtime, runtime.player.x, runtime.player.y, pulseColor, pulseRadius)
  triggerImpactEffect(runtime, pulseColor, pulseRadius * 2.4, pulseRadius * 1.8, 6)
  showRewardToast(runtime.feedback, {
    title: bannerText,
    subtitle: rewardSubtitle,
    accent: pulseColor,
  })
  spawnPlayerBurst(runtime.feedback, {
    x: runtime.player.x,
    y: runtime.player.y,
    accent: pulseColor,
    radius: pulseRadius * 1.3,
  })

  switch (cardId) {
    case 'projectile-count':
      highlightHudStat(runtime.feedback, {
        key: 'projectile',
        accent: pulseColor,
        fromValue: previousProjectileCount,
        toValue: build.projectileCount,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `主炮 x${build.projectileCount}`,
        accent: pulseColor,
        emphasis: 'strong',
      })
      break
    case 'wingman':
      highlightHudStat(runtime.feedback, {
        key: 'wingman',
        accent: pulseColor,
        fromValue: previousWingmanCount,
        toValue: build.wingmanCount,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `伴飞 +1`,
        accent: pulseColor,
        emphasis: 'strong',
      })
      break
    case 'max-hp':
      highlightHudStat(runtime.feedback, {
        key: 'hp',
        accent: pulseColor,
        ttlMs: 1250,
        fromValue: previousHp,
        toValue: runtime.player.hp,
        fromSecondary: previousMaxHp,
        toSecondary: runtime.player.maxHp,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: '生命上限 +5 / 生命 +5',
        accent: pulseColor,
        ttlMs: 1100,
        emphasis: 'strong',
      })
      break
    case 'full-repair':
      highlightHudStat(runtime.feedback, {
        key: 'hp',
        accent: pulseColor,
        ttlMs: 1200,
        fromValue: previousHp,
        toValue: runtime.player.hp,
        fromSecondary: previousMaxHp,
        toSecondary: runtime.player.maxHp,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `完全修复 ${runtime.player.hp}/${runtime.player.maxHp}`,
        accent: pulseColor,
        ttlMs: 1080,
        emphasis: 'strong',
      })
      break
    case 'overdrive':
      highlightHudStat(runtime.feedback, {
        key: 'overdrive',
        accent: pulseColor,
        ttlMs: 1400,
        fromValue: Math.ceil(previousOverdriveMs / 1000),
        toValue: Math.ceil(runtime.player.overdriveMs / 1000),
      })
      highlightHudStat(runtime.feedback, {
        key: 'wingman',
        accent: pulseColor,
        ttlMs: 1000,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: '超载启动 5s',
        accent: pulseColor,
        ttlMs: 1120,
        emphasis: 'strong',
      })
      break
    case 'fire-rate':
      highlightHudStat(runtime.feedback, {
        key: 'projectile',
        accent: pulseColor,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `冷却 ${getMainFireCooldownMs(build)}ms`,
        accent: pulseColor,
        emphasis: 'strong',
      })
      break
    case 'damage':
      highlightHudStat(runtime.feedback, {
        key: 'projectile',
        accent: pulseColor,
      })
      highlightHudStat(runtime.feedback, {
        key: 'wingman',
        accent: pulseColor,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `聚能 ${getMainFireDamage(build)} / ${getWingmanBeamDamage(build)}`,
        accent: pulseColor,
        emphasis: 'strong',
      })
      break
    case 'hunter-missile':
      highlightHudStat(runtime.feedback, {
        key: 'projectile',
        accent: pulseColor,
        fromValue: previousMissileLevel,
        toValue: build.missileLevel,
      })
      pushFloatingLabel(runtime.feedback, {
        x: runtime.player.x,
        y: runtime.player.y - 84,
        text: `追猎导弹 x${build.missileLevel}`,
        accent: pulseColor,
        emphasis: 'strong',
      })
      break
  }
}

export function getUpgradeOfferIntro() {
  return '答对后可选 1 张强化卡'
}
