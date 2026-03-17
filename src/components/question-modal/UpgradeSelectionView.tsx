import { useEffect, useRef, useState } from 'react'

import type { UpgradeOfferCard } from '../../game/upgrades'
import { UpgradeCardPreview } from './UpgradeCardPreview'
import styles from '../QuestionModal.module.css'

interface UpgradeSelectionViewProps {
  rewardOffer: UpgradeOfferCard[]
  onSelectUpgrade: (offerId: string) => void
}

export function UpgradeSelectionView({
  rewardOffer,
  onSelectUpgrade,
}: UpgradeSelectionViewProps) {
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const confirmTimerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current)
    }
  }, [])

  if (rewardOffer.length === 0) {
    return (
      <div className={styles.upgradePanel}>
        <div className={styles.upgradeHeader}>
          <div>
            <h2 className={styles.title}>本轮暂无可选强化</h2>
            <p className={styles.topic}>候选卡异常为空，建议直接返回战斗并检查当前状态。</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.upgradePanel}>
      <div className={styles.upgradeHeader}>
        <div>
          <h2 className={styles.title}>选择一张强化卡</h2>
          <p className={styles.topic}>候选已锁定。预览会循环演示本次强化的效果。</p>
        </div>
        <span className={styles.upgradeHint}>三选一</span>
      </div>

      <div className={styles.upgradeGrid}>
        {rewardOffer.map((card) => (
          <button
            key={card.offerId}
            type="button"
            className={`${styles.upgradeCard} ${selectedOfferId === card.offerId ? styles.upgradeCardSelected : ''}`}
            onClick={() => {
              if (selectedOfferId) {
                return
              }
              setSelectedOfferId(card.offerId)
              confirmTimerRef.current = window.setTimeout(() => {
                onSelectUpgrade(card.offerId)
              }, 170)
            }}
            disabled={selectedOfferId !== null}
          >
            <div className={styles.upgradeCardTop}>
              <span className={styles.upgradeKind}>{card.kindLabel}</span>
              <span className={styles.upgradeStack}>{card.stackLabel}</span>
            </div>
            <div className={styles.upgradeCardBody}>
              <div className={styles.upgradeTitle}>{card.title}</div>
              <UpgradeCardPreview cardId={card.id} />
            </div>
            <div className={styles.upgradeCardFooter}>
              <span className={styles.upgradeCurrentLabel}>当前状态</span>
              <span className={styles.upgradeCurrentValue}>{card.currentValue}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
