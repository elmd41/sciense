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
  onAnswer: (choiceId: string, choiceLabel: string) => void
  onContinue: () => void
}

const rewardLabels: Record<RewardKind, string> = {
  weapon: '答对升级武器',
  shield: '答对恢复生命',
  overdrive: '答对触发过载',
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

  return (
    <div className={styles.backdrop}>
      <section className={styles.panel}>
        <div className={styles.eyebrow}>
          <span>
            {reason === 'revive'
              ? `Emergency Recovery · ${question?.source === 'live' ? 'AI LIVE' : 'Fallback'}`
              : `AI Question Gate · ${question?.source === 'live' ? 'AI LIVE' : 'Fallback'}`}
          </span>
          {question ? <span className={styles.reward}>{rewardText}</span> : null}
        </div>

        {loading || !question ? (
          <div className={styles.loading}>
            {reason === 'revive'
              ? 'AI 馆长正在生成紧急复飞问题…'
              : 'AI 馆长正在根据当前 Boss 战生成问题…'}
          </div>
        ) : result ? (
          <div className={styles.feedback}>
            <h2 className={styles.feedbackTitle}>
              {reason === 'revive'
                ? result.isCorrect
                  ? '复飞通道已解锁'
                  : '复飞讲解已完成'
                : result.isCorrect
                  ? '武器系统已升级'
                  : '原因已解释，请重新作答'}
            </h2>
            <p className={styles.feedbackBody}>{result.explanation}</p>
            <button type="button" className={styles.continue} onClick={onContinue}>
              {result.isCorrect
                ? reason === 'revive'
                  ? '立即复飞'
                  : '继续战斗'
                : reason === 'revive' && attempts >= 1
                  ? '任务失败'
                  : '重新作答'}
            </button>
          </div>
        ) : (
          <>
            <h2 className={styles.title}>{question.prompt}</h2>
            <p className={styles.topic}>
              {reason === 'revive'
                ? `${question.topic} · 回答后才能恢复飞行`
                : `${question.topic} · 回答后才会解除 Boss 护盾`}
            </p>

            <div className={styles.choices}>
              {question.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className={styles.choice}
                  onClick={() => onAnswer(choice.id, choice.label)}
                >
                  <span className={styles.choiceLabel}>{choice.label}</span>
                  <span className={styles.choiceMeta}>
                    {reason === 'revive' ? '这题决定复飞质量' : '点击选择后继续当前 Boss 战'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
