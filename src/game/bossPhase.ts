import {
  BOSS_DESPERATION_THRESHOLD,
  BOSS_DIALOGUE_LOCK_MS,
  BOSS_DIALOGUE_TOTAL_MS,
} from './config'
import {
  addPulse,
  clamp,
  getActiveStage,
  pushHudMessage,
  type BossDialogueKind,
  type GameRuntime,
} from './runtime'
import { highlightHudStat, pushFloatingLabel } from './battleFeedback'
import { triggerImpactEffect } from './feedback'

function syncBossDialogueAnchor(state: GameRuntime) {
  state.bossDialogue.anchorX = state.boss.x
  state.bossDialogue.anchorY = state.boss.y - state.boss.r * 1.06
}

function showBossDialogue(state: GameRuntime, kind: BossDialogueKind, text: string) {
  state.bossDialogue.text = text
  state.bossDialogue.visible = true
  state.bossDialogue.ttlMs = BOSS_DIALOGUE_TOTAL_MS
  state.bossDialogue.maxTtlMs = BOSS_DIALOGUE_TOTAL_MS
  state.bossDialogue.kind = kind
  syncBossDialogueAnchor(state)
}

function pickRandomBossLine(lines: string[]) {
  if (lines.length === 0) {
    return ''
  }

  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0]
}

export function getBossDesperationThreshold(state: GameRuntime) {
  return getActiveStage(state).desperationThreshold ?? BOSS_DESPERATION_THRESHOLD
}

export function isBossDesperate(state: GameRuntime) {
  return state.boss.phase === 'desperation'
}

export function isBossPhaseBreaking(state: GameRuntime) {
  return state.boss.pendingPhaseBreak !== null
}

export function isBossActionLocked(state: GameRuntime) {
  return state.boss.phasePauseMs > 0
}

export function maybeStartOpeningTaunt(state: GameRuntime) {
  if (
    state.scene !== 'battle' ||
    state.stagePhase !== 'boss' ||
    state.stageIntroMs > 0 ||
    state.boss.openingTauntPlayed
  ) {
    return
  }

  const openingTaunt = pickRandomBossLine(getActiveStage(state).openingTaunts)
  state.boss.openingTauntPlayed = true
  state.boss.phasePauseMs = Math.max(state.boss.phasePauseMs, BOSS_DIALOGUE_LOCK_MS)
  showBossDialogue(state, 'intro', openingTaunt)
  highlightHudStat(state.feedback, {
    key: 'boss',
    accent: getActiveStage(state).accent,
    ttlMs: 1200,
  })
  addPulse(state, state.boss.x, state.boss.y, getActiveStage(state).accent, 88)
  triggerImpactEffect(state, getActiveStage(state).accent, 180, 120, 5)
}

export function queueBossDesperation(state: GameRuntime, overflowDamage: number) {
  if (state.boss.phase === 'desperation' || state.boss.pendingPhaseBreak === 'desperation') {
    state.boss.phaseOverflowDamage += overflowDamage
    return
  }

  const desperationTaunt = pickRandomBossLine(getActiveStage(state).desperationTaunts)
  state.boss.pendingPhaseBreak = 'desperation'
  state.boss.phasePauseMs = Math.max(state.boss.phasePauseMs, BOSS_DIALOGUE_LOCK_MS)
  state.boss.phaseOverflowDamage += overflowDamage
  state.boss.telegraphKind = null
  state.boss.telegraphMs = 0
  state.boss.telegraphTotalMs = 0
  state.boss.telegraphMarkers = []
  state.boss.patternBag = []
  state.bullets = []
  state.wingmanBeams = []
  state.bossHazards = []
  state.lightningTargets = []
  state.feedback.wingmanCharges = []
  showBossDialogue(state, 'phase-break', desperationTaunt)
  pushHudMessage(state, 'Boss 切入濒死协议，攻击升级。', 'alert', 3400)
  pushFloatingLabel(state.feedback, {
    x: state.boss.x,
    y: state.boss.y - state.boss.r * 0.84,
    text: state.stageIndex === 2 ? '终局协议' : '濒死协议',
    accent: '#ffc16b',
    ttlMs: 1200,
    rise: 44,
    emphasis: 'strong',
  })
  highlightHudStat(state.feedback, {
    key: 'boss',
    accent: '#ffc16b',
    ttlMs: 1500,
  })
  addPulse(state, state.boss.x, state.boss.y, '#ffc16b', 116)
  triggerImpactEffect(state, '#ffc16b', 260, 190, 10)
}

export function collectBossPhaseOverflowDamage(state: GameRuntime, dtMs: number) {
  state.boss.phasePauseMs = Math.max(0, state.boss.phasePauseMs - dtMs)

  if (state.bossDialogue.visible) {
    state.bossDialogue.ttlMs = Math.max(0, state.bossDialogue.ttlMs - dtMs)
    syncBossDialogueAnchor(state)
    if (state.bossDialogue.ttlMs === 0) {
      state.bossDialogue.visible = false
      state.bossDialogue.kind = null
      state.bossDialogue.text = ''
    }
  }

  if (state.boss.pendingPhaseBreak !== 'desperation' || state.boss.phasePauseMs > 0) {
    return 0
  }

  state.boss.phase = 'desperation'
  state.boss.pendingPhaseBreak = null
  state.boss.patternBag = []
  state.boss.lastPattern = null
  state.boss.fireCooldownMs = Math.min(state.boss.fireCooldownMs, 420)
  const overflowDamage = state.boss.phaseOverflowDamage
  state.boss.phaseOverflowDamage = 0

  if (overflowDamage <= 0) {
    return 0
  }

  return overflowDamage
}

export function applyBossPhaseOverflow(state: GameRuntime, damage: number) {
  if (damage <= 0) {
    return
  }

  state.boss.hp = clamp(state.boss.hp - damage, 0, state.boss.maxHp)
  state.boss.hitFlashMs = Math.max(state.boss.hitFlashMs, 160)
  addPulse(state, state.boss.x, state.boss.y, '#ffc16b', 34 + damage * 0.7)
  triggerImpactEffect(state, '#ffc16b', 170, 150, 7)
}

export function resetBossDialogue(state: GameRuntime) {
  state.boss.phasePauseMs = 0
  state.boss.pendingPhaseBreak = null
  state.boss.phaseOverflowDamage = 0
  state.boss.telegraphMarkers = []
  state.bossDialogue.visible = false
  state.bossDialogue.text = ''
  state.bossDialogue.ttlMs = 0
  state.bossDialogue.maxTtlMs = 0
  state.bossDialogue.kind = null
}

export function getBossPhaseLabel(state: GameRuntime) {
  if (state.boss.pendingPhaseBreak === 'desperation' || state.boss.phase === 'desperation') {
    return state.stageIndex === 2 ? '终局火力' : '濒死协议'
  }

  return '常规压制'
}
