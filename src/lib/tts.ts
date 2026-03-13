import type { GameTtsConfig } from '../types/game'
import { synthesizeGameSpeech } from './ai'

let currentConfig: GameTtsConfig = {
  mode: 'browser',
  enabled: false,
  profile: null,
}
let currentAudio: HTMLAudioElement | null = null
let requestVersion = 0

export function configureManagedTts(config: GameTtsConfig | null | undefined) {
  currentConfig = config ?? {
    mode: 'browser',
    enabled: false,
    profile: null,
  }
}

function speakBrowserText(text: string) {
  if (!text || !('speechSynthesis' in window)) {
    return
  }

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'zh-CN'
  utterance.rate = 1.02
  utterance.pitch = 1
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

export function stopManagedSpeech() {
  requestVersion += 1
  currentAudio?.pause()
  currentAudio = null
  window.speechSynthesis?.cancel()
}

export function speakManagedText(text: string, contextTag = 'gameplay') {
  const safeText = text.trim()
  if (!safeText) {
    return
  }

  const version = ++requestVersion
  if (currentConfig.mode !== 'remote' || !currentConfig.enabled || !currentConfig.profile?.id) {
    speakBrowserText(safeText)
    return
  }

  void synthesizeGameSpeech(safeText, contextTag)
    .then((record) => {
      if (requestVersion !== version) {
        return
      }

      currentAudio?.pause()
      const audio = new Audio(record.assetUrl)
      currentAudio = audio
      void audio.play().catch(() => {
        speakBrowserText(safeText)
      })
    })
    .catch(() => {
      if (requestVersion === version) {
        speakBrowserText(safeText)
      }
    })
}
