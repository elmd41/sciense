import type { KnowledgeWave } from '../data/stages'
import type { MissionQuestion, QuestionFlowReason, QuestionResolution } from '../types/game'
import type { UpgradeCardId, UpgradeOfferCard } from './upgrades'

export type QuestionModalPhase = 'question' | 'result' | 'upgrade-select'

export interface ModalState {
  phase: QuestionModalPhase
  reason: QuestionFlowReason
  loading: boolean
  seed: KnowledgeWave | null
  question: MissionQuestion | null
  result: QuestionResolution | null
  continueUnlockAtMs: number
  continueLockDurationMs: number
  openedAtMs: number
  attempts: number
  rewardOfferGenerated: boolean
  rewardClaimed: boolean
  rewardOffer: UpgradeOfferCard[]
  rewardSourceQuestionId: string | null
  selectedUpgradeId: UpgradeCardId | null
}

export function createLoadingModalState(
  reason: QuestionFlowReason,
  seed: KnowledgeWave,
): ModalState {
  return {
    phase: 'question',
    reason,
    loading: true,
    seed,
    question: null,
    result: null,
    continueUnlockAtMs: 0,
    continueLockDurationMs: 0,
    openedAtMs: performance.now(),
    attempts: 0,
    rewardOfferGenerated: false,
    rewardClaimed: false,
    rewardOffer: [],
    rewardSourceQuestionId: null,
    selectedUpgradeId: null,
  }
}

export function resetModalForRetry(modal: ModalState): ModalState {
  return {
    ...modal,
    phase: 'question',
    result: null,
    continueUnlockAtMs: 0,
    continueLockDurationMs: 0,
    openedAtMs: performance.now(),
    selectedUpgradeId: null,
  }
}
