import { useEffect, useRef } from 'react'

import { createUpgradePreviewScene, renderUpgradePreviewFrame } from '../../game/upgradePreview'
import type { UpgradeCardId } from '../../game/upgrades'
import styles from './UpgradeCardPreview.module.css'

interface UpgradeCardPreviewProps {
  cardId: UpgradeCardId
}

export function UpgradeCardPreview({ cardId }: UpgradeCardPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    const context = canvas.getContext('2d')
    if (!context) {
      return undefined
    }

    const previewScene = createUpgradePreviewScene(cardId)
    let animationFrameId = 0
    let startTime = performance.now()

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect()
      const width = Math.max(1, Math.round(bounds.width))
      const height = Math.max(1, Math.round(bounds.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
    }

    resizeCanvas()

    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas()
      startTime = performance.now()
    })
    resizeObserver.observe(canvas)

    const renderFrame = (now: number) => {
      renderUpgradePreviewFrame(context, previewScene, now - startTime)
      animationFrameId = window.requestAnimationFrame(renderFrame)
    }

    animationFrameId = window.requestAnimationFrame(renderFrame)

    return () => {
      window.cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
    }
  }, [cardId])

  return (
    <div className={styles.preview} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  )
}
