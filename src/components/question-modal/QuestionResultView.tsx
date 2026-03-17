import type { QuestionResolution } from '../../types/game'
import styles from '../QuestionModal.module.css'

interface QuestionResultViewProps {
  attempts: number
  result: QuestionResolution
  explanationLocked: boolean
  explanationProgress: number
  remainingMs: number
  onContinue: () => void
}

function getTakeawayText(result: QuestionResolution) {
  return result.isCorrect ? result.selectedLabel : result.correctLabel
}

export function QuestionResultView({
  attempts,
  result,
  explanationLocked,
  explanationProgress,
  remainingMs,
  onContinue,
}: QuestionResultViewProps) {
  const feedbackTone = result.isCorrect ? styles.feedbackPositive : styles.feedbackNegative
  const continueTone = result.isCorrect ? styles.continuePositive : styles.continueNegative
  const showCorrectAnswer = !result.isCorrect && attempts >= 1

  return (
    <div className={`${styles.feedback} ${feedbackTone}`}>
      <div className={styles.feedbackHero}>
        <div className={styles.resultBadge}>{result.isCorrect ? '回答正确' : '回答错误'}</div>
      </div>

      <div className={styles.explainerCard}>
        <div className={styles.explainerHeader}>
          <span className={styles.explainerLabel}>本题核心</span>
        </div>
        <div className={styles.explainerTakeawayBlock}>
          <span className={styles.explainerTakeawayTag}>
            {result.isCorrect ? '关键答案' : '正确答案'}
          </span>
          <div className={styles.explainerTakeaway}>{getTakeawayText(result)}</div>
        </div>
        <p className={styles.feedbackBody}>
          {result.explanation}
          {!result.isCorrect && attempts >= 1 ? ' 本轮强化窗口将关闭。' : ''}
        </p>
        <div className={styles.explainerTrack}>
          <div className={styles.explainerFill} style={{ transform: `scaleX(${explanationProgress})` }} />
        </div>
      </div>

      <div className={styles.feedbackFooter}>
        {showCorrectAnswer ? (
          <div className={styles.answerReveal}>
            <span className={styles.answerRevealLabel}>正确答案</span>
            <span className={styles.answerRevealValue}>{result.correctLabel}</span>
          </div>
        ) : null}

        <button
          type="button"
          className={`${styles.continue} ${continueTone}`}
          onClick={onContinue}
          disabled={explanationLocked}
        >
          {result.isCorrect
            ? '选择强化'
            : attempts >= 1
              ? '失去强化，继续战斗'
              : '再试一次'}
          {explanationLocked ? ` · ${Math.ceil(remainingMs / 1000)}s` : ''}
        </button>
      </div>
    </div>
  )
}
