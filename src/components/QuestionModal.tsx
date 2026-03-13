import { useMemo } from 'react'

import type {
  MissionQuestion,
  QuestionFlowReason,
  QuestionResolution,
  RewardKind,
} from '../types/game'
import styles from './QuestionModal.module.css'

interface QuestionModalProps {
  loading: boolean
  reason: QuestionFlowReason
  attempts: number
  question: MissionQuestion | null
  result: QuestionResolution | null
  onAnswer: (choiceId: string, choiceLabel: string, choiceIndex: number) => void
  onContinue: () => void
}

const rewardLabels: Record<RewardKind, string> = {
  weapon: '答对升级武器',
  shield: '答对恢复生命',
  overdrive: '答对触发过载',
}

const sourceLabels: Record<string, string> = {
  live: '实时 AI',
  configured: '题库题',
  fallback: '保底题',
}

export function QuestionModal({
  loading,
  reason,
  attempts,
  question,
  result,
  onAnswer,
  onContinue,
}: QuestionModalProps) {
  const feedbackTone = result ? (result.isCorrect ? styles.feedbackPositive : styles.feedbackNegative) : ''
  const continueTone = result ? (result.isCorrect ? styles.continuePositive : styles.continueNegative) : ''

  const rewardText = useMemo(() => {
    if (!question) {
      return ''
    }

    if (reason === 'revive') {
      return '通过后原地复飞'
    }

    if (question.rewardType === 'shield') {
      return `${rewardLabels[question.rewardType]} +${question.rewardValue}`
    }

    if (question.rewardType === 'weapon') {
      return rewardLabels[question.rewardType]
    }

    return `${rewardLabels[question.rewardType]} ${Math.round(question.rewardValue / 1000)}s`
  }, [question, reason])

  const sourceLabel = !question
    ? ''
    : sourceLabels[question.source] ?? question.source

  return (
    <div className={styles.backdrop}>
      <section className={styles.panel}>
        <div className={styles.eyebrow}>
          <span>
            {reason === 'revive'
              ? `紧急复飞 · ${sourceLabel}`
              : `知识关卡 · ${sourceLabel}`}
          </span>
          {question ? <span className={styles.reward}>{rewardText}</span> : null}
        </div>

        {loading || !question ? (
          <div className={styles.loading}>
            {reason === 'revive'
              ? '馆长正在调取紧急复飞题目…'
              : '馆长正在调取本轮题库题目…'}
          </div>
        ) : result ? (
          <div className={`${styles.feedback} ${feedbackTone}`}>
            <div className={styles.resultBadge}>
              {result.isCorrect ? '回答正确' : '回答错误'}
            </div>
            <h2 className={styles.feedbackTitle}>
              {result.isCorrect ? (reason === 'revive' ? '复飞成功' : '回答正确') : '回答错误'}
            </h2>
            <p className={styles.feedbackBody}>{result.explanation}</p>
            <button type="button" className={`${styles.continue} ${continueTone}`} onClick={onContinue}>
              {result.isCorrect
                ? reason === 'revive'
                  ? '立即复飞'
                  : '继续战斗'
                : reason === 'revive' && attempts >= 1
                  ? '任务失败'
                  : '重新作答'}
            </button>

            <div className={styles.answerAudit}>
              <div className={styles.auditRow}>
                <span className={styles.auditLabel}>你选</span>
                <span className={`${styles.auditValue} ${result.isCorrect ? styles.auditCorrect : styles.auditWrong}`}>
                  {result.selectedLabel}
                </span>
              </div>
              {!result.isCorrect ? (
                <div className={styles.auditRow}>
                  <span className={styles.auditLabel}>答案</span>
                  <span className={`${styles.auditValue} ${styles.auditCorrect}`}>
                    {result.correctLabel}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <h2 className={styles.title}>{question.prompt}</h2>
            <p className={styles.topic}>
              {reason === 'revive'
                ? `${question.topic} · 回答后才能恢复飞行`
                : `${question.topic} · 回答后才能继续压制 Boss 核心`}
            </p>

            <div className={styles.choices}>
              {question.choices.map((choice, index) => (
                <button
                  key={`question-choice-${index}`}
                  type="button"
                  className={styles.choice}
                  onClick={() => onAnswer(choice.id, choice.label, index)}
                >
                  <span className={styles.choiceLabel}>{choice.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
