import type { GameTtsConfig, QuestionAudioTextRole } from '../types/game'
import { fetchQuestionSpeechAsset } from './ai'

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

export function stopManagedSpeech() {
  requestVersion += 1
  currentAudio?.pause()
  currentAudio = null
  window.speechSynthesis?.cancel()
}

export function speakManagedText(
  text: string,
  contextTag = 'gameplay',
  options?: {
    questionBankId?: number | null
    textRole?: QuestionAudioTextRole
  },
) {
  const safeText = text.trim()
  if (!safeText || !currentConfig.enabled) {
    return
  }

  if (!options?.questionBankId || !options?.textRole) {
    return
  }

  const version = ++requestVersion
  if (currentConfig.mode !== 'remote' || !currentConfig.profile?.id) {
    return
  }

  void fetchQuestionSpeechAsset(options.questionBankId, options.textRole, contextTag)
    .then((record) => {
      if (requestVersion !== version) {
        return
      }

      currentAudio?.pause()
      const audio = new Audio(record.assetUrl)
      currentAudio = audio
      void audio.play().catch(() => {})
    })
    .catch(() => {})
}
