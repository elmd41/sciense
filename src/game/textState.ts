import { getBossThreatLabel } from './bossPatterns'
import {
  getActiveStage,
  getNextQuestionThresholdPercent,
  getStageQuestionCount,
  round,
  type GameRuntime,
} from './runtime'

export function buildTextState(state: GameRuntime) {
  return JSON.stringify({
    mode: state.scene,
    coordinateSystem: 'origin top-left; +x right; +y down',
    stage: state.stageIndex + 1,
    player: {
      x: round(state.player.x),
      y: round(state.player.y),
      hp: state.player.hp,
      weaponLevel: state.player.weaponLevel,
      overdriveMs: round(state.player.overdriveMs),
    },
    boss: {
      name: state.scene === 'menu' ? null : getActiveStage(state).bossName,
      hp: round(state.boss.hp),
      maxHp: state.boss.maxHp,
      x: round(state.boss.x),
      attack: state.boss.telegraphKind,
      threat: getBossThreatLabel(state),
    },
    questionState: {
      paused: state.questionPaused,
      loading: state.questionLoading,
      reason: state.questionReason,
      index: Math.min(state.questionIndex + 1, getStageQuestionCount()),
      pending: state.questionTriggerPending,
      nextThresholdPercent: getNextQuestionThresholdPercent(state),
      plannedReward: state.pendingRewardType,
      stageIntroMs: round(state.stageIntroMs),
      redeployMs: round(state.redeployMs),
    },
    bossHazards: state.bossHazards.slice(0, 6).map((hazard) => ({
      kind: hazard.kind,
      x: round(hazard.x),
      y: round(hazard.y),
      x2: hazard.x2 === undefined ? null : round(hazard.x2),
      y2: hazard.y2 === undefined ? null : round(hazard.y2),
      width: round(hazard.width),
      ttlMs: round(hazard.ttlMs),
    })),
    enemyProjectiles: state.bullets
      .filter((bullet) => bullet.owner === 'boss')
      .slice(0, 8)
      .map((bullet) => ({
        x: round(bullet.x),
        y: round(bullet.y),
      })),
    score: state.score,
    combo: state.session.combo,
    buffs: {
      overdriveActive: state.player.overdriveMs > 0,
      overdriveMs: round(state.player.overdriveMs),
      pendingReward: state.pendingRewardType,
    },
    ai: {
      mode: state.aiMode,
      text: state.hudMessage.text,
    },
  })
}
