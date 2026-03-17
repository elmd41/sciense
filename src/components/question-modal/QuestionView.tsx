import type { MissionQuestion } from '../../types/game'
import styles from '../QuestionModal.module.css'

interface QuestionViewProps {
  attempts: number
  question: MissionQuestion
  onAnswer: (choiceId: string, choiceLabel: string, choiceIndex: number) => void
}

export function QuestionView({ attempts, question, onAnswer }: QuestionViewProps) {
  return (
    <>
      <h2 className={styles.title}>{question.prompt}</h2>
      <p className={styles.topic}>
        {attempts >= 1
          ? `${question.topic} · 再答错会失去本轮强化`
          : `${question.topic} · 答对后可选 1 张强化卡`}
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
  )
}
