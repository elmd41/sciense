export type HudHighlightKey = 'hp' | 'projectile' | 'wingman' | 'overdrive' | 'boss'

export interface FloatingLabel {
  id: string
  x: number
  y: number
  text: string
  accent: string
  ttlMs: number
  maxTtlMs: number
  rise: number
  emphasis: 'normal' | 'strong'
}

export interface RewardToast {
  title: string
  subtitle: string
  accent: string
  ttlMs: number
  maxTtlMs: number
}

export interface WingmanCharge {
  id: string
  sourceId?: string
  x: number
  y: number
  targetX: number
  targetY: number
  damage: number
  accent: string
  temporary: boolean
  ttlMs: number
  maxTtlMs: number
}

export interface HudHighlight {
  key: HudHighlightKey
  accent: string
  ttlMs: number
  maxTtlMs: number
  fromValue?: number
  toValue?: number
  fromSecondary?: number
  toSecondary?: number
}

export interface BossImpact {
  id: string
  x: number
  y: number
  accent: string
  radius: number
  ttlMs: number
  maxTtlMs: number
  strong: boolean
}

export interface PlayerBurst {
  id: string
  x: number
  y: number
  accent: string
  radius: number
  ttlMs: number
  maxTtlMs: number
}

export interface ResolvedWingmanCharge {
  x: number
  y: number
  targetX: number
  targetY: number
  damage: number
  accent: string
  temporary: boolean
}

export interface CombatFeedbackState {
  nextId: number
  floatingLabels: FloatingLabel[]
  rewardToast: RewardToast | null
  wingmanCharges: WingmanCharge[]
  hudHighlights: HudHighlight[]
  bossImpacts: BossImpact[]
  playerBursts: PlayerBurst[]
}

interface FloatingLabelInput {
  x: number
  y: number
  text: string
  accent: string
  ttlMs?: number
  rise?: number
  emphasis?: FloatingLabel['emphasis']
}

interface RewardToastInput {
  title: string
  subtitle: string
  accent: string
  ttlMs?: number
}

interface WingmanChargeInput {
  sourceId?: string
  x: number
  y: number
  targetX: number
  targetY: number
  damage: number
  accent: string
  temporary: boolean
  ttlMs?: number
}

interface HudHighlightInput {
  key: HudHighlightKey
  accent: string
  ttlMs?: number
  fromValue?: number
  toValue?: number
  fromSecondary?: number
  toSecondary?: number
}

interface BossImpactInput {
  x: number
  y: number
  accent: string
  radius?: number
  ttlMs?: number
  strong?: boolean
}

interface PlayerBurstInput {
  x: number
  y: number
  accent: string
  radius?: number
  ttlMs?: number
}

const DEFAULT_FLOATING_LABEL_MS = 900
const DEFAULT_REWARD_TOAST_MS = 1450
const DEFAULT_CHARGE_MS = 320
const DEFAULT_HIGHLIGHT_MS = 950
const DEFAULT_BOSS_IMPACT_MS = 280
const DEFAULT_PLAYER_BURST_MS = 320

function allocId(state: CombatFeedbackState) {
  state.nextId += 1
  return `fx-${state.nextId}`
}

export function createCombatFeedbackState(): CombatFeedbackState {
  return {
    nextId: 0,
    floatingLabels: [],
    rewardToast: null,
    wingmanCharges: [],
    hudHighlights: [],
    bossImpacts: [],
    playerBursts: [],
  }
}

export function clearCombatFeedback(state: CombatFeedbackState) {
  state.floatingLabels = []
  state.rewardToast = null
  state.wingmanCharges = []
  state.hudHighlights = []
  state.bossImpacts = []
  state.playerBursts = []
}

export function pushFloatingLabel(state: CombatFeedbackState, input: FloatingLabelInput) {
  state.floatingLabels.push({
    id: allocId(state),
    x: input.x,
    y: input.y,
    text: input.text,
    accent: input.accent,
    ttlMs: input.ttlMs ?? DEFAULT_FLOATING_LABEL_MS,
    maxTtlMs: input.ttlMs ?? DEFAULT_FLOATING_LABEL_MS,
    rise: input.rise ?? 42,
    emphasis: input.emphasis ?? 'normal',
  })
}

export function showRewardToast(state: CombatFeedbackState, input: RewardToastInput) {
  const ttlMs = input.ttlMs ?? DEFAULT_REWARD_TOAST_MS
  state.rewardToast = {
    title: input.title,
    subtitle: input.subtitle,
    accent: input.accent,
    ttlMs,
    maxTtlMs: ttlMs,
  }
}

export function startWingmanCharges(state: CombatFeedbackState, inputs: WingmanChargeInput[]) {
  inputs.forEach((input) => {
    const ttlMs = input.ttlMs ?? DEFAULT_CHARGE_MS
    state.wingmanCharges.push({
      id: allocId(state),
      sourceId: input.sourceId,
      x: input.x,
      y: input.y,
      targetX: input.targetX,
      targetY: input.targetY,
      damage: input.damage,
      accent: input.accent,
      temporary: input.temporary,
      ttlMs,
      maxTtlMs: ttlMs,
    })
  })
}

export function syncWingmanChargeAnchors(
  state: CombatFeedbackState,
  anchors: Array<{ sourceId: string; x: number; y: number }>,
  targetX: number,
  targetY: number,
) {
  const anchorMap = new Map(anchors.map((anchor) => [anchor.sourceId, anchor]))
  state.wingmanCharges.forEach((charge) => {
    if (charge.sourceId) {
      const anchor = anchorMap.get(charge.sourceId)
      if (anchor) {
        charge.x = anchor.x
        charge.y = anchor.y
      }
    }
    charge.targetX = targetX
    charge.targetY = targetY
  })
}

export function updateWingmanChargeTargets(
  state: CombatFeedbackState,
  targetX: number,
  targetY: number,
) {
  state.wingmanCharges.forEach((charge) => {
    charge.targetX = targetX
    charge.targetY = targetY
  })
}

export function highlightHudStat(state: CombatFeedbackState, input: HudHighlightInput) {
  const ttlMs = input.ttlMs ?? DEFAULT_HIGHLIGHT_MS
  state.hudHighlights = state.hudHighlights.filter((highlight) => highlight.key !== input.key)
  state.hudHighlights.push({
    key: input.key,
    accent: input.accent,
    ttlMs,
    maxTtlMs: ttlMs,
    fromValue: input.fromValue,
    toValue: input.toValue,
    fromSecondary: input.fromSecondary,
    toSecondary: input.toSecondary,
  })
}

export function spawnBossImpact(state: CombatFeedbackState, input: BossImpactInput) {
  const ttlMs = input.ttlMs ?? DEFAULT_BOSS_IMPACT_MS
  state.bossImpacts.push({
    id: allocId(state),
    x: input.x,
    y: input.y,
    accent: input.accent,
    radius: input.radius ?? 26,
    ttlMs,
    maxTtlMs: ttlMs,
    strong: input.strong ?? false,
  })
}

export function spawnPlayerBurst(state: CombatFeedbackState, input: PlayerBurstInput) {
  const ttlMs = input.ttlMs ?? DEFAULT_PLAYER_BURST_MS
  state.playerBursts.push({
    id: allocId(state),
    x: input.x,
    y: input.y,
    accent: input.accent,
    radius: input.radius ?? 76,
    ttlMs,
    maxTtlMs: ttlMs,
  })
}

export function getHudHighlight(state: CombatFeedbackState, key: HudHighlightKey) {
  return state.hudHighlights.find((highlight) => highlight.key === key) ?? null
}

export function getHudHighlightProgress(state: CombatFeedbackState, key: HudHighlightKey) {
  const highlight = getHudHighlight(state, key)
  if (!highlight) {
    return 0
  }

  const elapsed = 1 - highlight.ttlMs / Math.max(1, highlight.maxTtlMs)
  return Math.max(0, Math.min(1, Math.sin(elapsed * Math.PI)))
}

export function getInterpolatedHighlightValue(
  state: CombatFeedbackState,
  key: HudHighlightKey,
  primary: number,
  secondary?: number,
) {
  const highlight = getHudHighlight(state, key)
  if (!highlight) {
    return {
      primary,
      secondary,
    }
  }

  const progress = 1 - highlight.ttlMs / Math.max(1, highlight.maxTtlMs)
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, progress)), 3)

  const nextPrimary =
    highlight.fromValue !== undefined && highlight.toValue !== undefined
      ? highlight.fromValue + (highlight.toValue - highlight.fromValue) * eased
      : primary
  const nextSecondary =
    secondary === undefined
      ? undefined
      : highlight.fromSecondary !== undefined && highlight.toSecondary !== undefined
        ? highlight.fromSecondary + (highlight.toSecondary - highlight.fromSecondary) * eased
        : secondary

  return {
    primary: nextPrimary,
    secondary: nextSecondary,
  }
}

export function updateCombatFeedback(state: CombatFeedbackState, dtMs: number) {
  const resolvedCharges: ResolvedWingmanCharge[] = []

  state.floatingLabels = state.floatingLabels.filter((label) => {
    label.ttlMs = Math.max(0, label.ttlMs - dtMs)
    return label.ttlMs > 0
  })

  if (state.rewardToast) {
    state.rewardToast.ttlMs = Math.max(0, state.rewardToast.ttlMs - dtMs)
    if (state.rewardToast.ttlMs <= 0) {
      state.rewardToast = null
    }
  }

  state.hudHighlights = state.hudHighlights.filter((highlight) => {
    highlight.ttlMs = Math.max(0, highlight.ttlMs - dtMs)
    return highlight.ttlMs > 0
  })

  state.bossImpacts = state.bossImpacts.filter((impact) => {
    impact.ttlMs = Math.max(0, impact.ttlMs - dtMs)
    return impact.ttlMs > 0
  })

  state.playerBursts = state.playerBursts.filter((burst) => {
    burst.ttlMs = Math.max(0, burst.ttlMs - dtMs)
    return burst.ttlMs > 0
  })

  const nextCharges: WingmanCharge[] = []
  state.wingmanCharges.forEach((charge) => {
    charge.ttlMs = Math.max(0, charge.ttlMs - dtMs)
    if (charge.ttlMs <= 0) {
      resolvedCharges.push({
        x: charge.x,
        y: charge.y,
        targetX: charge.targetX,
        targetY: charge.targetY,
        damage: charge.damage,
        accent: charge.accent,
        temporary: charge.temporary,
      })
      return
    }
    nextCharges.push(charge)
  })
  state.wingmanCharges = nextCharges

  return resolvedCharges
}
