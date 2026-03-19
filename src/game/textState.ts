import { getBossThreatLabel } from './bossPatterns'
import type { ModalState } from './questionModalState'
import { getEffectiveProjectileCount, getEffectiveWingmanCount } from './playerBuild'
import {
  getActiveStage,
  getAiStatusLabel,
  getNextQuestionDelayRemainingMs,
  getNextQuestionGateType,
  getNextQuestionThresholdPercent,
  getPlayerArenaBounds,
  getQuestionGateCount,
  round,
  type GameRuntime,
} from './runtime'

export function buildTextState(state: GameRuntime, modal: ModalState | null = null) {
  return JSON.stringify({
    mode: state.scene,
    coordinateSystem: 'origin top-left; +x right; +y down',
    arena: getPlayerArenaBounds(),
    stage: state.stageIndex + 1,
    player: {
      x: round(state.player.x),
      y: round(state.player.y),
      hp: state.player.hp,
      maxHp: state.player.maxHp,
      projectileCount: state.player.build.projectileCount,
      effectiveProjectileCount: getEffectiveProjectileCount(state.player.build, state.player.overdriveMs),
      wingmanCount: state.player.build.wingmanCount,
      effectiveWingmanCount: getEffectiveWingmanCount(state.player.build, state.player.overdriveMs),
      fireRateLevel: state.player.build.fireRateLevel,
      damageLevel: state.player.build.damageLevel,
      overdriveMs: round(state.player.overdriveMs),
      wingmanCooldownMs: round(state.player.wingmanFireCooldownMs),
    },
    boss: {
      name: state.scene === 'menu' ? null : getActiveStage(state).bossName,
      hp: round(state.boss.hp),
      maxHp: state.boss.maxHp,
      x: round(state.boss.x),
      attack: state.boss.telegraphKind,
      threat: getBossThreatLabel(state),
      phase: state.boss.phase,
      phasePauseMs: round(state.boss.phasePauseMs),
      pendingPhaseBreak: state.boss.pendingPhaseBreak,
      patternBagSize: state.boss.patternBag.length,
    },
    questionState: {
      paused: state.questionPaused,
      loading: state.questionLoading,
      reason: state.questionReason,
      phase: modal?.phase ?? null,
      attempts: modal?.attempts ?? 0,
      rewardOfferGenerated: modal?.rewardOfferGenerated ?? false,
      rewardClaimed: modal?.rewardClaimed ?? false,
      rewardSourceQuestionId: modal?.rewardSourceQuestionId ?? null,
      index: Math.min(state.questionGateIndex + 1, getQuestionGateCount()),
      pending: state.questionTriggerPending,
      nextTriggerType: getNextQuestionGateType(state),
      nextDelayRemainingMs: round(getNextQuestionDelayRemainingMs(state) ?? 0),
      nextThresholdPercent: getNextQuestionThresholdPercent(state),
      stageIntroMs: round(state.stageIntroMs),
      redeployMs: round(state.redeployMs),
      offer: (modal?.rewardOffer ?? []).map((card) => ({
        id: card.id,
        offerId: card.offerId,
        title: card.title,
        kind: card.kindLabel,
        currentValue: card.currentValue,
        stackLabel: card.stackLabel,
      })),
    },
    bossHazards: state.bossHazards.slice(0, 6).map((hazard) => ({
      kind: hazard.kind,
      style: hazard.style ?? 'laser',
      x: round(hazard.x),
      y: round(hazard.y),
      x2: hazard.x2 === undefined ? null : round(hazard.x2),
      y2: hazard.y2 === undefined ? null : round(hazard.y2),
      width: round(hazard.width),
      ttlMs: round(hazard.ttlMs),
      delayMs: round(hazard.delayMs ?? 0),
    })),
    enemyDrones: state.enemyDrones.map((drone) => ({
      id: drone.id,
      x: round(drone.x),
      y: round(drone.y),
      hp: drone.hp,
      maxHp: drone.maxHp,
      cooldownMs: round(drone.fireCooldownMs),
      slot: drone.slot,
    })),
    lightningTargets: state.lightningTargets.map((target) => ({
      x: round(target.x),
      y: round(target.y),
      width: round(target.width),
      height: round(target.height),
      strikeDelayMs: round(target.strikeDelayMs),
      struck: target.struck,
      chainIndex: target.chainIndex,
    })),
    enemyProjectiles: state.bullets
      .filter((bullet) => bullet.owner === 'boss')
      .slice(0, 8)
      .map((bullet) => ({
        x: round(bullet.x),
        y: round(bullet.y),
      })),
    allyBeams: state.wingmanBeams.slice(0, 4).map((beam) => ({
      x1: round(beam.x1),
      y1: round(beam.y1),
      x2: round(beam.x2),
      y2: round(beam.y2),
      ttlMs: round(beam.ttlMs),
      damage: beam.damage,
    })),
    score: state.score,
    combo: state.session.combo,
    buffs: {
      overdriveActive: state.player.overdriveMs > 0,
      overdriveMs: round(state.player.overdriveMs),
    },
    feedback: {
      rewardToast: state.feedback.rewardToast
        ? {
            title: state.feedback.rewardToast.title,
            subtitle: state.feedback.rewardToast.subtitle,
          }
        : null,
      wingmanChargeCount: state.feedback.wingmanCharges.length,
      hudHighlights: state.feedback.hudHighlights.map((highlight) => highlight.key),
      floatingLabels: state.feedback.floatingLabels.slice(0, 2).map((label) => ({
        text: label.text,
        x: round(label.x),
        y: round(label.y),
      })),
    },
    bossDialogue: {
      visible: state.bossDialogue.visible,
      text: state.bossDialogue.visible ? state.bossDialogue.text : null,
      kind: state.bossDialogue.kind,
      ttlMs: round(state.bossDialogue.ttlMs),
      anchorX: round(state.bossDialogue.anchorX),
      anchorY: round(state.bossDialogue.anchorY),
    },
    controls: {
      move: 'drag',
    },
    ai: {
      mode: state.aiMode,
      label: getAiStatusLabel(state),
      text: state.hudMessage.text,
    },
  })
}
