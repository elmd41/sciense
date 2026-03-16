import { useEffect, useMemo, useState } from 'react'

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
  continueUnlockAtMs: number
  rewardType: RewardKind | null
  rewardValue: number
  onAnswer: (choiceId: string, choiceLabel: string, choiceIndex: number) => void
  onContinue: () => void
}

const rewardLabels: Record<RewardKind, string> = {
  weapon: '答对激活火力模组',
  shield: '答对补充护盾',
  overdrive: '答对触发过载',
}

const sourceLabels: Record<string, string> = {
  live: '实时 AI',
  configured: '题库题',
  fallback: '保底题',
}

function formatRewardText(reason: QuestionFlowReason, rewardType: RewardKind | null, rewardValue: number) {
  if (reason === 'revive') {
    return '通过后原地复飞'
  }

  if (!rewardType) {
    return '答对获得战术强化'
  }

  if (rewardType === 'shield') {
    return `${rewardLabels[rewardType]} +${rewardValue}`
  }

  if (rewardType === 'weapon') {
    return rewardLabels[rewardType]
  }

  return `${rewardLabels[rewardType]} ${Math.round(rewardValue / 1000)}s`
}

export function QuestionModal({
  loading,
  reason,
  attempts,
  question,
  result,
  continueUnlockAtMs,
  rewardType,
  rewardValue,
  onAnswer,
  onContinue,
}: QuestionModalProps) {
  const feedbackTone = result ? (result.isCorrect ? styles.feedbackPositive : styles.feedbackNegative) : ''
  const continueTone = result ? (result.isCorrect ? styles.continuePositive : styles.continueNegative) : ''

  const rewardText = useMemo(
    () => formatRewardText(reason, rewardType, rewardValue),
    [reason, rewardType, rewardValue],
  )
  const [now, setNow] = useState(() => performance.now())

  const sourceLabel = !question
    ? ''
    : sourceLabels[question.source] ?? question.source

  useEffect(() => {
    if (!result) {
      return undefined
    }

    const timer = window.setInterval(() => {
      setNow(performance.now())
    }, 100)

    return () => window.clearInterval(timer)
  }, [result, continueUnlockAtMs])

  const effectiveNow = result ? Math.max(now, continueUnlockAtMs - 3000) : now
  const remainingMs = result ? Math.max(0, continueUnlockAtMs - effectiveNow) : 0
  const explanationLocked = remainingMs > 0
  const explanationProgress = result ? Math.max(0, Math.min(1, 1 - remainingMs / 3000)) : 0

  return (
    <div className={styles.backdrop}>
      <section className={styles.panel}>
        <div className={styles.eyebrow}>
          <span>
            {reason === 'revive'
              ? `紧急复飞 · ${sourceLabel}`
              : `知识关卡 · ${sourceLabel}`}
          </span>
          <span className={styles.reward}>{rewardText}</span>
        </div>

        {loading || !question ? (
          <div className={styles.loading}>
            {reason === 'revive'
              ? '馆长正在调取紧急复飞题目…'
              : '馆长正在调取本轮随机题目…'}
          </div>
        ) : result ? (
          <div className={`${styles.feedback} ${feedbackTone}`}>
            <div className={styles.resultBadge}>
              {result.isCorrect ? '回答正确' : '回答错误'}
            </div>
            <h2 className={styles.feedbackTitle}>
              {result.isCorrect ? (reason === 'revive' ? '复飞成功' : '判断正确') : '判断失误'}
            </h2>

            <div className={styles.explainerCard}>
              <div className={styles.explainerHeader}>
                <span className={styles.explainerLabel}>讲解已锁定</span>
                <span className={styles.explainerTimer}>
                  {explanationLocked ? `强制阅读 ${Math.ceil(remainingMs / 1000)}s` : '讲解完成'}
                </span>
              </div>
              <p className={styles.feedbackBody}>
                {result.explanation}
                {!result.isCorrect && reason === 'stage' && attempts >= 1 ? ' 本轮强化窗口将关闭。' : ''}
              </p>
              <div className={styles.explainerTrack}>
                <div className={styles.explainerFill} style={{ transform: `scaleX(${explanationProgress})` }} />
              </div>
            </div>

            <button
              type="button"
              className={`${styles.continue} ${continueTone}`}
              onClick={onContinue}
              disabled={explanationLocked}
            >
              {result.isCorrect
                ? reason === 'revive'
                  ? '立即复飞'
                  : '继续战斗'
                : reason === 'revive' && attempts >= 1
                  ? '任务失败'
                  : reason === 'stage' && attempts >= 1
                    ? '失去强化，继续战斗'
                    : '再试一次'}
              {explanationLocked ? ` · ${Math.ceil(remainingMs / 1000)}s` : ''}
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
                : attempts >= 1
                  ? `${question.topic} · 再错一次将失去本轮强化`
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
