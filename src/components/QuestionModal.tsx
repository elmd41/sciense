import { useEffect, useState } from 'react'

import type { ModalState } from '../game/questionModalState'
import { getUpgradeOfferIntro, type UpgradeOfferCard } from '../game/upgrades'
import type { MissionQuestion, QuestionResolution } from '../types/game'
import { QuestionResultView } from './question-modal/QuestionResultView'
import { QuestionView } from './question-modal/QuestionView'
import { UpgradeSelectionView } from './question-modal/UpgradeSelectionView'
import styles from './QuestionModal.module.css'

interface QuestionModalProps {
  phase: ModalState['phase']
  loading: boolean
  attempts: number
  question: MissionQuestion | null
  result: QuestionResolution | null
  continueUnlockAtMs: number
  continueLockDurationMs: number
  rewardOffer: UpgradeOfferCard[]
  onAnswer: (choiceId: string, choiceLabel: string, choiceIndex: number) => void
  onContinue: () => void
  onSelectUpgrade: (offerId: string) => void
}

export function QuestionModal({
  phase,
  loading,
  attempts,
  question,
  result,
  continueUnlockAtMs,
  continueLockDurationMs,
  rewardOffer,
  onAnswer,
  onContinue,
  onSelectUpgrade,
}: QuestionModalProps) {
  const [now, setNow] = useState(() => performance.now())

  useEffect(() => {
    if (phase !== 'result') {
      return undefined
    }

    const timer = window.setInterval(() => {
      setNow(performance.now())
    }, 100)

    return () => window.clearInterval(timer)
  }, [phase, continueUnlockAtMs])

  const effectiveNow = phase === 'result' ? Math.max(now, continueUnlockAtMs - continueLockDurationMs) : now
  const remainingMs = phase === 'result' ? Math.max(0, continueUnlockAtMs - effectiveNow) : 0
  const explanationLocked = remainingMs > 0
  const explanationTotalMs = Math.max(1, continueLockDurationMs)
  const explanationProgress =
    phase === 'result'
      ? Math.max(0, Math.min(1, 1 - remainingMs / explanationTotalMs))
      : 0

  return (
    <div className={styles.backdrop}>
      <section className={`${styles.panel} ${phase === 'upgrade-select' ? styles.panelWide : ''}`}>
        <div className={styles.eyebrow}>
          <span>知识关卡</span>
          {phase === 'question' ? <span className={styles.reward}>{getUpgradeOfferIntro()}</span> : null}
        </div>

        {loading || !question ? (
          <div className={styles.loading}>题目载入中…</div>
        ) : phase === 'result' && result ? (
          <QuestionResultView
            attempts={attempts}
            result={result}
            explanationLocked={explanationLocked}
            explanationProgress={explanationProgress}
            remainingMs={remainingMs}
            onContinue={onContinue}
          />
        ) : phase === 'upgrade-select' ? (
          <UpgradeSelectionView rewardOffer={rewardOffer} onSelectUpgrade={onSelectUpgrade} />
        ) : (
          <QuestionView attempts={attempts} question={question} onAnswer={onAnswer} />
        )}
      </section>
    </div>
  )
}
