/**
 * 游戏音频管理器
 * 
 * 功能：
 * - 音效预加载和缓存（使用 AudioBuffer）
 * - 背景音乐（使用 HTML5 Audio 流式播放）
 * - 双音量控制（BGM / SFX 分别调节）
 * - 并发播放限制（Voice Limiting）
 * - 浏览器自动播放限制处理
 */

type SoundName = 'enemy-explode' | 'wingman-beam' | 'missile-launch' | 'boss-defeat' | 'correct' | 'wrong'

interface AudioManagerState {
  audioContext: AudioContext | null
  masterGain: GainNode | null
  buffers: Map<SoundName, AudioBuffer>
  bgmAudio: HTMLAudioElement | null
  bgmVolume: number
  sfxVolume: number
  lastPlayTime: Map<SoundName, number>
  isResumed: boolean
  muted: boolean
}

const state: AudioManagerState = {
  audioContext: null,
  masterGain: null,
  buffers: new Map(),
  bgmAudio: null,
  bgmVolume: 0.5,
  sfxVolume: 0.7,
  lastPlayTime: new Map(),
  isResumed: false,
  muted: false,
}

const SOUND_PATHS: Record<SoundName, string> = {
  'enemy-explode': '/sounds/enemy-explode.mp3',
  'wingman-beam': '/sounds/wingman-beam.mp3',
  'missile-launch': '/sounds/missile-launch.mp3',
  'boss-defeat': '/sounds/boss-defeat.mp3',
  'correct': '/sounds/correct.mp3',
  'wrong': '/sounds/wrong.mp3',
}

const BGM_PATH = '/sounds/bgm.mp3'
const MIN_PLAY_INTERVAL_MS = 50

/**
 * 初始化音频系统
 */
export function initAudio(): Promise<void> {
  if (state.audioContext) {
    return Promise.resolve()
  }

  try {
    state.audioContext = new AudioContext()
    state.masterGain = state.audioContext.createGain()
    state.masterGain.connect(state.audioContext.destination)
  } catch {
    console.warn('AudioContext not supported')
    return Promise.resolve()
  }

  return Promise.resolve()
}

/**
 * 激活音频上下文（首次用户交互时调用）
 */
export async function resumeAudioContext(): Promise<void> {
  if (state.isResumed || !state.audioContext) {
    return
  }

  if (state.audioContext.state === 'suspended') {
    await state.audioContext.resume()
  }
  
  state.isResumed = true
}

/**
 * 预加载所有音效
 */
export async function preloadSounds(): Promise<void> {
  if (!state.audioContext) {
    return
  }

  const loadPromises = Object.entries(SOUND_PATHS).map(async ([name, path]) => {
    try {
      const response = await fetch(path)
      const arrayBuffer = await response.arrayBuffer()
      const audioBuffer = await state.audioContext!.decodeAudioData(arrayBuffer)
      state.buffers.set(name as SoundName, audioBuffer)
    } catch (error) {
      console.warn(`Failed to load sound: ${name}`, error)
    }
  })

  await Promise.all(loadPromises)
}

/**
 * 播放音效
 */
export function playSound(name: SoundName): void {
  if (!state.audioContext || !state.masterGain || state.muted) {
    return
  }

  // 如果音频上下文被挂起，尝试恢复
  if (state.audioContext.state === 'suspended') {
    state.audioContext.resume().catch(() => {})
  }

  if (!state.isResumed) {
    return
  }

  // 并发播放限制
  const now = Date.now()
  const lastTime = state.lastPlayTime.get(name) || 0
  if (now - lastTime < MIN_PLAY_INTERVAL_MS) {
    return
  }
  state.lastPlayTime.set(name, now)

  const buffer = state.buffers.get(name)
  if (!buffer) {
    console.warn(`[Audio] Sound buffer not loaded: ${name}`)
    return
  }

  const source = state.audioContext.createBufferSource()
  source.buffer = buffer

  const gainNode = state.audioContext.createGain()
  // 对数缩放音量
  gainNode.gain.value = state.sfxVolume * state.sfxVolume

  source.connect(gainNode)
  gainNode.connect(state.masterGain)

  source.onended = () => {
    source.disconnect()
    gainNode.disconnect()
  }

  source.start(0)
}

/**
 * 播放背景音乐
 */
export function playBgm(): void {
  if (state.bgmAudio || state.muted) {
    return
  }

  if (!state.isResumed) {
    return
  }

  const audio = new Audio(BGM_PATH)
  audio.loop = true
  audio.volume = state.bgmVolume * state.bgmVolume
  
  audio.play().catch(() => {
    // 自动播放限制，等待用户交互后再播放
  })

  state.bgmAudio = audio
}

/**
 * 停止背景音乐
 */
export function stopBgm(): void {
  if (state.bgmAudio) {
    state.bgmAudio.pause()
    state.bgmAudio.currentTime = 0
    state.bgmAudio = null
  }
}

/**
 * 设置背景音乐音量
 */
export function setBgmVolume(volume: number): void {
  state.bgmVolume = Math.max(0, Math.min(1, volume))
  if (state.bgmAudio) {
    state.bgmAudio.volume = state.bgmVolume * state.bgmVolume
  }
}

/**
 * 设置音效音量
 */
export function setSfxVolume(volume: number): void {
  state.sfxVolume = Math.max(0, Math.min(1, volume))
}

/**
 * 获取背景音乐音量
 */
export function getBgmVolume(): number {
  return state.bgmVolume
}

/**
 * 获取音效音量
 */
export function getSfxVolume(): number {
  return state.sfxVolume
}

/**
 * 切换静音
 */
export function toggleMute(): boolean {
  state.muted = !state.muted
  
  if (state.muted) {
    stopBgm()
  } else if (state.bgmAudio === null) {
    playBgm()
  }
  
  return state.muted
}

/**
 * 获取静音状态
 */
export function isMuted(): boolean {
  return state.muted
}

/**
 * 挂起音频系统（组件卸载时调用）
 */
export function suspendAudio(): void {
  if (state.audioContext && state.audioContext.state === 'running') {
    state.audioContext.suspend()
  }
}

/**
 * 恢复音频系统
 */
export function resumeAudio(): void {
  if (state.audioContext && state.audioContext.state === 'suspended') {
    state.audioContext.resume()
  }
}
