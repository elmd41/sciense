import { getActiveStage, round, type GameRuntime } from './runtime'
import { getBossThreatLabel } from './bossPatterns'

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
      index: state.questionIndex + 1,
      nextInMs: Math.max(0, round(state.nextQuestionAtMs - state.stageElapsedMs)),
    },
    enemyProjectiles: state.bullets
      .filter((bullet) => bullet.owner === 'boss')
      .slice(0, 8)
      .map((bullet) => ({
        x: round(bullet.x),
        y: round(bullet.y),
      })),
    score: state.score,
    combo: state.session.combo,
    ai: {
      mode: state.aiMode,
      text: state.hudMessage.text,
    },
  })
}
