import { useEffect, useMemo, useState } from 'react'

import {
  activateTtsProfile,
  ApiError,
  deleteQuestion,
  generateAiQuestions,
  getAdminBootstrap,
  getStoredAdminKey,
  getUsageStats,
  importDefaultQuestions,
  rotateAdminKey,
  saveAiApiSettings,
  saveQuestion,
  saveTtsProfile,
  setStoredAdminKey,
  syncAllQuestionAudioAssets,
  syncQuestionAudioAsset,
  synthesizeTtsPreview,
} from '../lib/ai'
import type {
  AdminBootstrap,
  AiQuestionGenerationRequest,
  ManagedTtsProfile,
  QuestionAudioAsset,
  QuestionAudioTextRole,
  QuestionBankItem,
  TtsGenerationRecord,
} from '../types/game'
import styles from './AdminApp.module.css'

type AdminTab = 'questions' | 'audio' | 'voice'
type QuestionDraft = Omit<QuestionBankItem, 'id' | 'createdAt' | 'updatedAt'>
type TtsProfileDraft = Omit<ManagedTtsProfile, 'id' | 'createdAt' | 'updatedAt'>
type QuestionGeneratorDraft = AiQuestionGenerationRequest
type AdminKeyChangeDraft = {
  currentKey: string
  newKey: string
  confirmKey: string
}
type ApiSettingsDraft = {
  aiApiKey: string
  ttsApiKey: string
  useAiForTts: boolean
}

const EDITOR_CHOICE_IDS = ['option-a', 'option-b', 'option-c'] as const
const AUDIO_ROLES: QuestionAudioTextRole[] = ['correct_insight', 'wrong_explanation']
const AUDIO_ROLE_LABELS: Record<QuestionAudioTextRole, string> = {
  correct_insight: '答对讲解',
  wrong_explanation: '答错讲解',
}
const AUDIO_STATUS_LABELS: Record<string, string> = {
  ready: '已固定',
  pending: '生成中',
  error: '失败',
  stale: '待刷新',
  missing: '未生成',
}
const TAB_SEQUENCE: AdminTab[] = ['questions', 'audio', 'voice']
const TAB_LABELS: Record<AdminTab, string> = {
  questions: '题库',
  audio: '讲解语音',
  voice: '音色',
}

function buildProfileInternalName(profile: Pick<ManagedTtsProfile, 'voice' | 'model' | 'languageType'>) {
  return `${profile.voice}-${profile.model}-${profile.languageType}`
}

function buildEditorChoices(sourceChoices: Array<{ id: string; label: string; tag?: string }> = [], sourceCorrectId?: string) {
  const choices = EDITOR_CHOICE_IDS.map((id, index) => ({ id, label: sourceChoices[index]?.label ?? '', tag: '' }))
  const correctIndex = sourceChoices.findIndex((choice) => choice.id === sourceCorrectId)
  return { choices, correctId: EDITOR_CHOICE_IDS[correctIndex >= 0 ? correctIndex : 0] }
}

const emptyQuestionDraft = (): QuestionDraft => ({ code: '', topic: '', prompt: '', ...buildEditorChoices(), correctInsight: '', wrongExplanation: '', priority: 0, isActive: true, source: 'manual' })
const emptyProfileDraft = (): TtsProfileDraft => ({ name: buildProfileInternalName({ voice: 'Cherry', model: 'qwen3-tts-flash', languageType: 'Chinese' }), provider: 'dashscope', model: 'qwen3-tts-flash', voice: 'Cherry', languageType: 'Chinese', instructions: '', promptOptimize: false, outputFormat: 'wav', isActive: false })
const emptyGeneratorDraft = (): QuestionGeneratorDraft => ({ count: 3, topicHint: '' })
const emptyAdminKeyChangeDraft = (): AdminKeyChangeDraft => ({ currentKey: '', newKey: '', confirmKey: '' })
const emptyApiSettingsDraft = (): ApiSettingsDraft => ({ aiApiKey: '', ttsApiKey: '', useAiForTts: true })

function buildQuestionDraft(question: QuestionBankItem | null): QuestionDraft {
  if (!question) return emptyQuestionDraft()
  return { code: question.code, topic: question.topic, prompt: question.prompt, ...buildEditorChoices(question.choices, question.correctId), correctInsight: question.correctInsight, wrongExplanation: question.wrongExplanation, priority: question.priority, isActive: question.isActive, source: question.source }
}

function formatAuditAction(actionType: string) {
  const labels: Record<string, string> = { create_question: '新建题目', update_question: '保存题目', delete_question: '删除题目', import_default_questions: '补默认题库', generate_questions: 'AI 入库', create_tts_profile: '新建音色', update_tts_profile: '保存音色', activate_tts_profile: '启用音色', preview_tts: '试听语音', sync_question_audio_batch: '批量补齐讲解', sync_question_audio_single: '单题重生成', update_admin_key: '修改管理密钥', update_ai_settings: '更新 AI Key' }
  return labels[actionType] ?? actionType
}

function getAudioStatus(asset?: QuestionAudioAsset | null) {
  return asset?.status ?? 'missing'
}

export function AdminApp() {
  const [bootstrap, setBootstrap] = useState<AdminBootstrap | null>(null)
  const [activeTab, setActiveTab] = useState<AdminTab>('questions')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('管理端正在同步。')
  const [adminUnlocked, setAdminUnlocked] = useState(Boolean(getStoredAdminKey()))
  const [adminKeyDraft, setAdminKeyDraft] = useState(getStoredAdminKey())
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | 'new'>('new')
  const [selectedProfileId, setSelectedProfileId] = useState<number | 'new'>('new')
  const [questionDraft, setQuestionDraft] = useState<QuestionDraft>(emptyQuestionDraft())
  const [profileDraft, setProfileDraft] = useState<TtsProfileDraft>(emptyProfileDraft())
  const [generatorDraft, setGeneratorDraft] = useState<QuestionGeneratorDraft>(emptyGeneratorDraft())
  const [previewText, setPreviewText] = useState('欢迎来到科技馆，请准备进入 AI 星舰馆长挑战站。')
  const [previewRecord, setPreviewRecord] = useState<TtsGenerationRecord | null>(null)
  const [showAdminKeyDialog, setShowAdminKeyDialog] = useState(false)
  const [adminKeyChangeDraft, setAdminKeyChangeDraft] = useState<AdminKeyChangeDraft>(emptyAdminKeyChangeDraft())
  const [apiSettingsDraft, setApiSettingsDraft] = useState<ApiSettingsDraft>(emptyApiSettingsDraft())
  const [totalQuestionsServed, setTotalQuestionsServed] = useState(0)

  async function loadAdmin(preferredQuestionId?: number | 'new', preferredProfileId?: number | 'new') {
    if (!getStoredAdminKey()) {
      setBootstrap(null)
      setLoading(false)
      setMessage('请输入管理密钥。')
      return
    }
    setLoading(true)
    try {
      const data = await getAdminBootstrap()
      setBootstrap(data)

      // 尝试获取统计数据，失败不影响主流程
      try {
        const stats = await getUsageStats()
        setTotalQuestionsServed(stats.totalQuestionsServed)
      } catch {
        // 统计数据获取失败，保持当前值或显示0
        console.warn('Failed to load usage stats')
      }

      const nextQuestionId = preferredQuestionId === undefined ? data.questions[0]?.id ?? 'new' : preferredQuestionId
      const nextProfileId = preferredProfileId === undefined ? data.activeTtsProfile?.id ?? data.ttsProfiles[0]?.id ?? 'new' : preferredProfileId
      setSelectedQuestionId(nextQuestionId)
      setSelectedProfileId(nextProfileId)
      setQuestionDraft(buildQuestionDraft(nextQuestionId === 'new' ? null : data.questions.find((item) => item.id === nextQuestionId) ?? null))
      const selectedProfile = nextProfileId === 'new' ? null : data.ttsProfiles.find((item) => item.id === nextProfileId) ?? null
      setProfileDraft(selectedProfile ? { name: selectedProfile.name, provider: selectedProfile.provider, model: selectedProfile.model, voice: selectedProfile.voice, languageType: selectedProfile.languageType, instructions: selectedProfile.instructions, promptOptimize: selectedProfile.promptOptimize, outputFormat: selectedProfile.outputFormat, isActive: selectedProfile.isActive } : emptyProfileDraft())
      setApiSettingsDraft((prev) => ({
        ...prev,
        aiApiKey: '',
        ttsApiKey: '',
        useAiForTts: data.aiSettings?.useAiForTts ?? true,
      }))
      setMessage('已同步最新状态。')
    } catch (error) {
      setBootstrap(null)
      if (error instanceof ApiError && error.status === 401) {
        setStoredAdminKey('')
        setAdminUnlocked(false)
        setMessage('管理密钥无效。')
      } else if (error instanceof ApiError && error.status === 503) {
        setMessage('后端未配置 ADMIN_API_KEY。')
      } else {
        setMessage(`同步失败：${error instanceof Error ? error.message : '未知错误'}`)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!adminUnlocked) {
      setBootstrap(null)
      setLoading(false)
      setMessage('请输入管理密钥。')
      return
    }
    void loadAdmin()
  }, [adminUnlocked])

  const activeQuestion = selectedQuestionId === 'new' ? null : bootstrap?.questions.find((item) => item.id === selectedQuestionId) ?? null
  const activeProfile = selectedProfileId === 'new' ? null : bootstrap?.ttsProfiles.find((item) => item.id === selectedProfileId) ?? null
  const audioIndex = useMemo(() => {
    const map = new Map<string, QuestionAudioAsset>()
    for (const asset of bootstrap?.questionAudioAssets ?? []) map.set(`${asset.questionId}:${asset.textRole}`, asset)
    return map
  }, [bootstrap?.questionAudioAssets])

  function openQuestionEditor(question: QuestionBankItem | null) {
    setSelectedQuestionId(question?.id ?? 'new')
    setQuestionDraft(buildQuestionDraft(question))
  }

  function openProfileEditor(profile: ManagedTtsProfile | null) {
    setSelectedProfileId(profile?.id ?? 'new')
    setProfileDraft(profile ? { name: profile.name, provider: profile.provider, model: profile.model, voice: profile.voice, languageType: profile.languageType, instructions: profile.instructions, promptOptimize: profile.promptOptimize, outputFormat: profile.outputFormat, isActive: profile.isActive } : emptyProfileDraft())
  }

  async function handleUnlockAdmin() {
    const nextKey = adminKeyDraft.trim()
    if (!nextKey) return setMessage('请输入管理密钥。')

    setLoading(true)
    setMessage('正在验证管理密钥…')

    try {
      // 先保存密钥，尝试调用需要认证的接口验证
      setStoredAdminKey(nextKey)
      await getAdminBootstrap()

      // 验证成功，设置为已解锁
      setAdminUnlocked(true)
      setMessage('管理密钥验证成功。')
    } catch (error) {
      // 验证失败，清空密钥
      setStoredAdminKey('')
      setAdminUnlocked(false)

      if (error instanceof ApiError && error.status === 401) {
        setMessage('管理密钥无效，请重新输入。')
      } else if (error instanceof ApiError && error.status === 503) {
        setMessage('后端未配置 ADMIN_API_KEY。')
      } else {
        setMessage(`验证失败：${error instanceof Error ? error.message : '未知错误'}`)
      }
    } finally {
      setLoading(false)
    }
  }

  function handleResetAdminKey() {
    setStoredAdminKey('')
    setAdminUnlocked(false)
    setBootstrap(null)
    setAdminKeyDraft('')
    setShowAdminKeyDialog(false)
    setAdminKeyChangeDraft(emptyAdminKeyChangeDraft())
    setMessage('请输入新的管理密钥。')
  }

  async function handleRotateAdminKey() {
    const currentKey = adminKeyChangeDraft.currentKey.trim()
    const newKey = adminKeyChangeDraft.newKey.trim()
    const confirmKey = adminKeyChangeDraft.confirmKey.trim()

    if (!currentKey || !newKey || !confirmKey) return setMessage('请完整填写当前密钥和两次新密钥。')
    if (newKey !== confirmKey) return setMessage('两次输入的新密钥不一致。')
    if (newKey === currentKey) return setMessage('新密钥不能与当前密钥相同。')

    setSaving(true)
    try {
      await rotateAdminKey(currentKey, newKey, confirmKey)
      setStoredAdminKey(newKey)
      setAdminKeyDraft('')
      setAdminKeyChangeDraft(emptyAdminKeyChangeDraft())
      setShowAdminKeyDialog(false)
      setMessage('管理密钥已更新，当前会话已切换到新密钥。')
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`修改管理密钥失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveQuestion() {
    if (questionDraft.choices.some((choice) => !choice.label.trim())) return setMessage('请先补齐三个选项。')
    if (!questionDraft.topic.trim() || !questionDraft.prompt.trim()) return setMessage('请先填写主题和题面。')
    setSaving(true)
    try {
      const saved = await saveQuestion(questionDraft, selectedQuestionId === 'new' ? undefined : selectedQuestionId)
      setMessage(`已保存题目：${saved.topic}`)
      await loadAdmin(saved.id, selectedProfileId)
    } catch (error) {
      setMessage(`保存题目失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteQuestion() {
    if (selectedQuestionId === 'new') return
    setSaving(true)
    try {
      await deleteQuestion(selectedQuestionId)
      setMessage('题目已删除。')
      await loadAdmin('new', selectedProfileId)
    } catch (error) {
      setMessage(`删除题目失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleImportDefaults() {
    setSaving(true)
    try {
      const result = await importDefaultQuestions()
      setMessage(`默认题库补齐完成，本次新增 ${result.inserted} 题。`)
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`导入默认题库失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleGenerateQuestions() {
    setSaving(true)
    try {
      const result = await generateAiQuestions(generatorDraft)
      if (result.questions[0]) openQuestionEditor(result.questions[0])
      setMessage(result.inserted > 0 ? `AI 已入库 ${result.inserted} 题，重复 ${result.skippedDuplicates} 题。` : `没有写入新题，重复 ${result.skippedDuplicates} 题。`)
      await loadAdmin(result.questions[0]?.id ?? selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`AI 出题失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveProfile() {
    setSaving(true)
    try {
      const saved = await saveTtsProfile({ ...profileDraft, name: buildProfileInternalName(profileDraft), outputFormat: 'wav' }, selectedProfileId === 'new' ? undefined : selectedProfileId)
      setMessage(`已保存音色：${saved.voice}`)
      await loadAdmin(selectedQuestionId, saved.id)
    } catch (error) {
      setMessage(`保存音色失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleActivateProfile() {
    if (selectedProfileId === 'new') return
    setSaving(true)
    try {
      const profile = await activateTtsProfile(selectedProfileId)
      setMessage(`已启用音色：${profile.voice}`)
      await loadAdmin(selectedQuestionId, profile.id)
      setActiveTab('audio')
    } catch (error) {
      setMessage(`启用音色失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handlePreviewTts() {
    setSaving(true)
    try {
      const record = await synthesizeTtsPreview(previewText, selectedProfileId === 'new' ? undefined : selectedProfileId, 'admin-preview')
      setPreviewRecord(record)
      setMessage(record.cached ? '试听命中缓存。' : '已生成新的试听语音。')
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`生成语音失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleSyncAllAudio(questionIds?: number[]) {
    setSaving(true)
    try {
      const result = await syncAllQuestionAudioAssets(questionIds)
      setMessage(questionIds?.length ? '当前题的讲解语音已进入补齐队列。' : `已为 ${result.questionIds.length} 题创建讲解补齐任务。`)
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`补齐讲解语音失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleSyncSelectedAudio() {
    if (selectedQuestionId === 'new') return setMessage('请先选择题目。')
    setSaving(true)
    try {
      await syncQuestionAudioAsset(selectedQuestionId)
      setMessage('当前题讲解语音已重生成。')
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`重生成失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveAiSettings() {
    setSaving(true)
    try {
      await saveAiApiSettings({
        aiApiKey: apiSettingsDraft.aiApiKey,
        ttsApiKey: apiSettingsDraft.ttsApiKey,
        useAiForTts: apiSettingsDraft.useAiForTts,
      })
      setMessage('AI Key 配置已保存。')
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`保存 AI Key 失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  const audioSummary = bootstrap?.audioGenerationSummary
  const aiSettings = bootstrap?.aiSettings
  const recentWrites = bootstrap?.recentAdminWrites ?? []
  const recentGenerations = (bootstrap?.ttsGenerations ?? []).slice(0, 6)
  const supportsPromptOptimization = profileDraft.model.startsWith('qwen3-tts-instruct')
  const selectedAudioAssets = AUDIO_ROLES.map((role) => ({
    role,
    asset: selectedQuestionId === 'new' ? null : audioIndex.get(`${selectedQuestionId}:${role}`) ?? null,
  }))

  if (!adminUnlocked) {
    return (
      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <div className={styles.brand}>
            <div className={styles.eyebrow}>科普控制台</div>
            <h1 className={styles.title}>展项管理端</h1>
            <p className={styles.subtitle}>输入密钥后进入题库、讲解语音和音色管理。</p>
          </div>
          <div className={styles.navButtons}>
            <button type="button" className={styles.primaryButton} onClick={() => (window.location.href = '/')}>返回游戏端</button>
          </div>
          <div className={styles.sidebarSection}>
            <div className={styles.eyebrow}>状态</div>
            <div className={styles.empty}>{message}</div>
          </div>
        </aside>
        <main className={styles.main}>
          <div className={styles.content}>
            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <h2 className={styles.panelTitle}>输入管理密钥</h2>
                <span className={styles.badgeSoft}>ADMIN_API_KEY</span>
              </div>
              <label className={styles.fieldWide}>
                <span className={styles.label}>管理密钥</span>
                <input className={styles.input} type="password" value={adminKeyDraft} onChange={(event) => setAdminKeyDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') handleUnlockAdmin() }} />
              </label>
              <div className={styles.rowWrap}>
                <button type="button" className={styles.primaryButton} disabled={loading} onClick={() => void handleUnlockAdmin()}>解锁</button>
                <button type="button" className={styles.ghostButton} disabled={loading} onClick={handleResetAdminKey}>清空</button>
              </div>
            </section>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.eyebrow}>科普控制台</div>
          <h1 className={styles.title}>展项管理端</h1>
        </div>
        <div className={styles.navButtons}>
          <button type="button" className={styles.primaryButton} onClick={() => (window.location.href = '/')}>返回游戏端</button>
          <button type="button" className={styles.ghostButton} onClick={handleResetAdminKey}>重新输入密钥</button>
          <button type="button" className={styles.ghostButton} onClick={() => { setAdminKeyChangeDraft(emptyAdminKeyChangeDraft()); setShowAdminKeyDialog(true) }}>修改系统密钥</button>
          <button type="button" className={styles.ghostButton} onClick={() => void loadAdmin(selectedQuestionId, selectedProfileId)}>刷新</button>
        </div>
        <div className={styles.stats}>
          <div className={styles.statCard}><div className={styles.statLabel}>累计出题</div><div className={styles.statValue}>{totalQuestionsServed}</div></div>
          <div className={styles.statCard}><div className={styles.statLabel}>启用题目</div><div className={styles.statValue}>{bootstrap?.activeQuestionCount ?? 0}</div></div>
          <div className={styles.statCard}><div className={styles.statLabel}>当前音色</div><div className={styles.statValue}>{bootstrap?.activeTtsProfile?.voice ?? '未启用'}</div></div>
        </div>
        <div className={styles.sidebarSection}>
          <div className={styles.eyebrow}>写入证据</div>
          <div className={styles.empty}>{bootstrap?.lastAdminWriteAt ? new Date(bootstrap.lastAdminWriteAt).toLocaleString() : '暂无'}</div>
        </div>
        <div className={styles.sidebarSection}>
          <div className={styles.eyebrow}>最近写入</div>
          <div className={styles.auditList}>
            {recentWrites.length ? recentWrites.map((item) => (
              <div key={item.id} className={styles.auditItem}>
                <div className={styles.listTitle}>{formatAuditAction(item.actionType)}</div>
                <div className={styles.listMeta}>
                  <span className={item.status === 'success' ? styles.badgeSoft : styles.badgeWarm}>{item.status === 'success' ? '成功' : '失败'}</span>
                  <span>{new Date(item.createdAt).toLocaleString()}</span>
                </div>
              </div>
            )) : <div className={styles.empty}>还没有写操作。</div>}
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.toolbar}>
          <div>
            <h2 className={styles.toolbarTitle}>{TAB_LABELS[activeTab]}</h2>
            <p className={styles.toolbarHint}>{loading ? '同步中…' : message}</p>
          </div>
          <div className={styles.row}>
            {saving ? <span className={styles.spinner} /> : null}
            <span className={styles.badge}>{bootstrap?.questions.length ?? 0} 题</span>
            <span className={styles.badgeSoft}>{bootstrap?.activeTtsProfile ? `音色 ${bootstrap.activeTtsProfile.voice}` : '未启用音色'}</span>
          </div>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="管理端分区">
          {TAB_SEQUENCE.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`${styles.tabButton} ${activeTab === tab ? styles.tabButtonActive : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        <section className={styles.content}>
          <div className={styles.column}>
            {activeTab === 'questions' ? (
              <>
                <section className={styles.panel}>
                  <div className={styles.panelTitleRow}>
                    <h3 className={styles.panelTitle}>题目操作</h3>
                    <div className={styles.rowWrap}>
                      <button type="button" className={styles.smallButton} disabled={saving} onClick={() => openQuestionEditor(null)}>新建</button>
                      <button type="button" className={styles.smallButton} disabled={saving} onClick={() => void handleImportDefaults()}>补默认</button>
                    </div>
                  </div>
                  <div className={styles.formGrid}>
                    <label className={styles.field}><span className={styles.label}>生成数量</span><input className={styles.input} type="number" min={1} max={8} value={generatorDraft.count} onChange={(event) => setGeneratorDraft({ ...generatorDraft, count: Math.min(8, Math.max(1, Number(event.target.value) || 1)) })} /></label>
                    <label className={styles.fieldWide}><span className={styles.label}>主题提示</span><input className={styles.input} value={generatorDraft.topicHint} onChange={(event) => setGeneratorDraft({ ...generatorDraft, topicHint: event.target.value })} placeholder="留空则随机生成" /></label>
                  </div>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleGenerateQuestions()}>AI 入库</button>
                    <button type="button" className={styles.ghostButton} disabled={saving} onClick={() => setGeneratorDraft(emptyGeneratorDraft())}>重置</button>
                  </div>
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelTitleRow}><h3 className={styles.panelTitle}>题库列表</h3></div>
                  <div className={styles.list}>
                    {bootstrap?.questions.map((question) => (
                      <button key={question.id} type="button" className={`${styles.listItemButton} ${question.id === selectedQuestionId ? styles.listItemActive : ''}`} onClick={() => openQuestionEditor(question)}>
                        <div className={styles.listTitle}>{question.topic}</div>
                        <div className={styles.muted}>{question.prompt}</div>
                        <div className={styles.listMeta}>
                          <span className={styles.badge}>{question.source === 'ai-generated' ? 'AI' : '手动'}</span>
                          <span className={question.isActive ? styles.badgeSoft : styles.badgeWarm}>{question.isActive ? '启用' : '停用'}</span>
                          <span>{new Date(question.updatedAt).toLocaleString()}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            ) : null}

            {activeTab === 'audio' ? (
              <section className={styles.panel}>
                <div className={styles.panelTitleRow}>
                  <h3 className={styles.panelTitle}>固定讲解概览</h3>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSyncAllAudio()}>批量补齐</button>
                    <button type="button" className={styles.ghostButton} disabled={saving || selectedQuestionId === 'new'} onClick={() => void handleSyncSelectedAudio()}>重生成当前题</button>
                  </div>
                </div>
                <div className={styles.summaryGrid}>
                  <div className={styles.statCard}><div className={styles.statLabel}>已固定</div><div className={styles.statValue}>{audioSummary?.ready ?? 0}</div></div>
                  <div className={styles.statCard}><div className={styles.statLabel}>生成中</div><div className={styles.statValue}>{audioSummary?.pending ?? 0}</div></div>
                  <div className={styles.statCard}><div className={styles.statLabel}>待刷新</div><div className={styles.statValue}>{(audioSummary?.stale ?? 0) + (audioSummary?.missing ?? 0)}</div></div>
                  <div className={styles.statCard}><div className={styles.statLabel}>失败</div><div className={styles.statValue}>{audioSummary?.error ?? 0}</div></div>
                </div>
                <div className={styles.list}>
                  {bootstrap?.questions.map((question) => {
                    const correctAsset = audioIndex.get(`${question.id}:correct_insight`)
                    const wrongAsset = audioIndex.get(`${question.id}:wrong_explanation`)
                    return (
                      <button key={question.id} type="button" className={`${styles.listItemButton} ${question.id === selectedQuestionId ? styles.listItemActive : ''}`} onClick={() => openQuestionEditor(question)}>
                        <div className={styles.listTitle}>{question.topic}</div>
                        <div className={styles.listMeta}>
                          <span className={styles.badge}>对：{AUDIO_STATUS_LABELS[getAudioStatus(correctAsset)]}</span>
                          <span className={styles.badgeWarm}>错：{AUDIO_STATUS_LABELS[getAudioStatus(wrongAsset)]}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>
            ) : null}

            {activeTab === 'voice' ? (
              <section className={styles.panel}>
                <div className={styles.panelTitleRow}>
                  <h3 className={styles.panelTitle}>音色列表</h3>
                  <button type="button" className={styles.smallButton} disabled={saving} onClick={() => openProfileEditor(null)}>新建</button>
                </div>
                <div className={styles.list}>
                  {bootstrap?.ttsProfiles.map((profile) => (
                    <button key={profile.id} type="button" className={`${styles.listItemButton} ${profile.id === selectedProfileId ? styles.listItemActive : ''}`} onClick={() => openProfileEditor(profile)}>
                      <div className={styles.listTitle}>{profile.voice}</div>
                      <div className={styles.listMeta}>
                        <span>{profile.model}</span>
                        {profile.isActive ? <span className={styles.badgeSoft}>启用中</span> : null}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <div className={styles.column}>
            {activeTab === 'questions' ? (
              <section className={styles.panel}>
                <div className={styles.panelTitleRow}>
                  <h3 className={styles.panelTitle}>{activeQuestion ? `编辑题目 #${activeQuestion.id}` : '新建题目'}</h3>
                  {activeQuestion ? <span className={styles.badgeSoft}>{new Date(activeQuestion.updatedAt).toLocaleString()}</span> : null}
                </div>
                <div className={styles.formGrid}>
                  <label className={styles.field}><span className={styles.label}>主题</span><input className={styles.input} value={questionDraft.topic} onChange={(event) => setQuestionDraft({ ...questionDraft, topic: event.target.value })} /></label>
                  <label className={styles.fieldWide}><span className={styles.label}>题面</span><input className={styles.input} value={questionDraft.prompt} onChange={(event) => setQuestionDraft({ ...questionDraft, prompt: event.target.value })} /></label>
                </div>
                <div className={styles.choiceGrid}>
                  {questionDraft.choices.map((choice, index) => (
                    <div key={`choice-slot-${index}`} className={`${styles.choiceCard} ${questionDraft.correctId === choice.id ? styles.choiceCardActive : ''}`}>
                      <div className={styles.choiceHeader}>
                        <span className={styles.label}>选项 {index + 1}</span>
                        <button type="button" className={questionDraft.correctId === choice.id ? styles.choicePillActive : styles.choicePill} onClick={() => setQuestionDraft({ ...questionDraft, correctId: choice.id })}>
                          {questionDraft.correctId === choice.id ? '正确' : '设为正确'}
                        </button>
                      </div>
                      <input className={styles.input} value={choice.label} onChange={(event) => { const choices = questionDraft.choices.slice(); choices[index] = { ...choice, label: event.target.value }; setQuestionDraft({ ...questionDraft, choices }) }} />
                    </div>
                  ))}
                </div>
                <div className={styles.formGrid}>
                  <label className={styles.field}><span className={styles.label}>启用</span><select className={styles.select} value={questionDraft.isActive ? 'true' : 'false'} onChange={(event) => setQuestionDraft({ ...questionDraft, isActive: event.target.value === 'true' })}><option value="true">启用</option><option value="false">停用</option></select></label>
                  <label className={styles.fieldWide}><span className={styles.label}>答对讲解</span><textarea className={styles.textarea} value={questionDraft.correctInsight} onChange={(event) => setQuestionDraft({ ...questionDraft, correctInsight: event.target.value })} /></label>
                  <label className={styles.fieldWide}><span className={styles.label}>答错讲解</span><textarea className={styles.textarea} value={questionDraft.wrongExplanation} onChange={(event) => setQuestionDraft({ ...questionDraft, wrongExplanation: event.target.value })} /></label>
                </div>
                <div className={styles.splitActions}>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSaveQuestion()}>保存题目</button>
                    <button type="button" className={styles.ghostButton} disabled={saving} onClick={() => openQuestionEditor(null)}>清空表单</button>
                  </div>
                  <button type="button" className={styles.dangerButton} disabled={saving || selectedQuestionId === 'new'} onClick={() => void handleDeleteQuestion()}>删除</button>
                </div>
              </section>
            ) : null}

            {activeTab === 'audio' ? (
              <section className={styles.panel}>
                <div className={styles.panelTitleRow}>
                  <h3 className={styles.panelTitle}>当前题讲解语音</h3>
                  {activeQuestion ? <span className={styles.badge}>#{activeQuestion.id}</span> : null}
                </div>
                {activeQuestion ? (
                  <>
                    <div className={styles.audioCard}>
                      <div className={styles.audioTitle}>{activeQuestion.topic}</div>
                      <div className={styles.muted}>{activeQuestion.prompt}</div>
                    </div>
                    {selectedAudioAssets.map(({ role, asset }) => {
                      const status = getAudioStatus(asset)
                      return (
                        <div key={role} className={styles.historyItem}>
                          <div className={styles.panelTitleRow}>
                            <div>
                              <div className={styles.listTitle}>{AUDIO_ROLE_LABELS[role]}</div>
                              <div className={styles.muted}>{asset?.previewText ?? (role === 'correct_insight' ? activeQuestion.correctInsight : activeQuestion.wrongExplanation)}</div>
                            </div>
                            <span className={status === 'ready' ? styles.badgeSoft : status === 'error' ? styles.badgeWarm : styles.badge}>{AUDIO_STATUS_LABELS[status]}</span>
                          </div>
                          <div className={styles.listMeta}>
                            <span>{asset ? new Date(asset.updatedAt).toLocaleString() : '未生成'}</span>
                            {asset?.errorMessage ? <span>{asset.errorMessage}</span> : null}
                          </div>
                          {asset?.assetUrl && status === 'ready' ? <audio controls src={asset.assetUrl} style={{ width: '100%', marginTop: 12 }} /> : <div className={styles.empty}>当前还没有可复用音频。</div>}
                        </div>
                      )
                    })}
                  </>
                ) : <div className={styles.empty}>先选择题目。</div>}
              </section>
            ) : null}

            {activeTab === 'voice' ? (
              <>
                <section className={styles.panel}>
                  <div className={styles.panelTitleRow}>
                    <h3 className={styles.panelTitle}>API Key 配置（千问）</h3>
                    <span className={styles.badgeSoft}>
                      {aiSettings?.configured ? 'AI 已配置' : 'AI 未配置'}
                    </span>
                  </div>
                  <div className={styles.formGrid}>
                    <label className={styles.fieldWide}>
                      <span className={styles.label}>AI API Key</span>
                      <input
                        className={styles.input}
                        type="password"
                        value={apiSettingsDraft.aiApiKey}
                        onChange={(event) => setApiSettingsDraft({ ...apiSettingsDraft, aiApiKey: event.target.value })}
                        placeholder={aiSettings?.aiApiKeyMasked ? `已配置：${aiSettings.aiApiKeyMasked}` : '请输入 AI API Key'}
                      />
                      <span className={styles.fieldHint}>
                        留空表示保持当前 Key 不变。
                      </span>
                    </label>
                    <label className={styles.field}>
                      <span className={styles.label}>TTS Key 来源</span>
                      <select
                        className={styles.select}
                        value={apiSettingsDraft.useAiForTts ? 'reuse' : 'separate'}
                        onChange={(event) => setApiSettingsDraft({
                          ...apiSettingsDraft,
                          useAiForTts: event.target.value === 'reuse',
                        })}
                      >
                        <option value="reuse">复用 AI Key</option>
                        <option value="separate">单独填写 TTS Key</option>
                      </select>
                    </label>
                    {!apiSettingsDraft.useAiForTts ? (
                      <label className={styles.fieldWide}>
                        <span className={styles.label}>独立 TTS API Key</span>
                        <input
                          className={styles.input}
                          type="password"
                          value={apiSettingsDraft.ttsApiKey}
                          onChange={(event) => setApiSettingsDraft({ ...apiSettingsDraft, ttsApiKey: event.target.value })}
                          placeholder={aiSettings?.ttsApiKeyMasked ? `已配置：${aiSettings.ttsApiKeyMasked}` : '请输入 TTS API Key'}
                        />
                        <span className={styles.fieldHint}>
                          仅当你希望 TTS 使用另一套 Key 时填写。
                        </span>
                      </label>
                    ) : null}
                  </div>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSaveAiSettings()}>
                      保存 API Key
                    </button>
                    <span className={styles.fieldHint}>
                      当前模型：{aiSettings?.model ?? '未知'} / 提供方：{aiSettings?.provider ?? '未知'}
                    </span>
                  </div>
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelTitleRow}>
                    <h3 className={styles.panelTitle}>{activeProfile ? `编辑音色 #${activeProfile.id}` : '新建音色'}</h3>
                    {activeProfile?.isActive ? <span className={styles.badgeSoft}>当前生效</span> : null}
                  </div>
                  <div className={styles.formGrid}>
                    <label className={styles.field}><span className={styles.label}>模型</span><select className={styles.select} value={profileDraft.model} onChange={(event) => setProfileDraft({ ...profileDraft, model: event.target.value, promptOptimize: event.target.value.startsWith('qwen3-tts-instruct') ? profileDraft.promptOptimize : false })}><option value="qwen3-tts-flash">qwen3-tts-flash</option><option value="qwen3-tts-instruct-flash">qwen3-tts-instruct-flash</option></select></label>
                    <label className={styles.field}><span className={styles.label}>音色</span><select className={styles.select} value={profileDraft.voice} onChange={(event) => setProfileDraft({ ...profileDraft, voice: event.target.value })}>{(bootstrap?.voicePresets.length ? bootstrap.voicePresets : [{ label: profileDraft.voice, value: profileDraft.voice }]).map((voice) => <option key={voice.value} value={voice.value}>{voice.label}</option>)}</select></label>
                    <label className={styles.field}><span className={styles.label}>语言</span><select className={styles.select} value={profileDraft.languageType} onChange={(event) => setProfileDraft({ ...profileDraft, languageType: event.target.value })}><option value="Chinese">中文</option><option value="English">英文</option></select></label>
                    <label className={styles.field}><span className={styles.label}>提示优化</span><select className={styles.select} value={profileDraft.promptOptimize ? 'true' : 'false'} disabled={!supportsPromptOptimization} onChange={(event) => setProfileDraft({ ...profileDraft, promptOptimize: event.target.value === 'true' })}><option value="false">关闭</option><option value="true">自动润色</option></select><span className={styles.fieldHint}>{supportsPromptOptimization ? '只会润色讲解指令本身，适合 instruct 模型。' : '当前模型不会使用这个选项。'}</span></label>
                    <label className={styles.fieldWide}><span className={styles.label}>讲解指令</span><textarea className={styles.textarea} value={profileDraft.instructions} onChange={(event) => setProfileDraft({ ...profileDraft, instructions: event.target.value })} placeholder="例如：亲切、清楚、节奏慢一点。" /></label>
                  </div>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSaveProfile()}>保存音色</button>
                    <button type="button" className={styles.ghostButton} disabled={saving || selectedProfileId === 'new'} onClick={() => void handleActivateProfile()}>设为当前</button>
                  </div>
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelTitleRow}><h3 className={styles.panelTitle}>试听与最近记录</h3></div>
                  <label className={styles.fieldWide}><span className={styles.label}>试听文本</span><textarea className={styles.textarea} value={previewText} onChange={(event) => setPreviewText(event.target.value)} /></label>
                  <div className={styles.rowWrap}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handlePreviewTts()}>生成试听</button>
                    {previewRecord ? <span className={styles.badge}>{previewRecord.cached ? '缓存命中' : '新生成'}</span> : null}
                  </div>
                  {previewRecord ? <div className={styles.audioCard}><div className={styles.audioTitle}>{previewRecord.profile?.voice ?? bootstrap?.activeTtsProfile?.voice ?? '当前音色'}</div><audio controls src={previewRecord.assetUrl} style={{ width: '100%', marginTop: 12 }} /></div> : null}
                  <div className={styles.historyList}>
                    {recentGenerations.length ? recentGenerations.map((item) => (
                      <div key={item.id} className={styles.historyItem}>
                        <div className={styles.listTitle}>{item.contextTag}</div>
                        <div className={styles.muted}>{item.text}</div>
                        <div className={styles.listMeta}><span>{item.characters} 字</span><span>{new Date(item.createdAt).toLocaleString()}</span></div>
                      </div>
                    )) : <div className={styles.empty}>还没有试听记录。</div>}
                  </div>
                </section>
              </>
            ) : null}
          </div>
        </section>
      </main>

      {showAdminKeyDialog ? (
        <div className={styles.dialogBackdrop} onClick={() => { if (!saving) { setShowAdminKeyDialog(false); setAdminKeyChangeDraft(emptyAdminKeyChangeDraft()) } }}>
          <section className={styles.dialog} onClick={(event) => event.stopPropagation()}>
            <div className={styles.panelTitleRow}>
              <div>
                <h3 className={styles.panelTitle}>修改管理密钥</h3>
                <div className={styles.fieldHint}>保存后当前页会自动切到新密钥，旧密钥立即失效。</div>
              </div>
              <button type="button" className={styles.smallButton} disabled={saving} onClick={() => { setShowAdminKeyDialog(false); setAdminKeyChangeDraft(emptyAdminKeyChangeDraft()) }}>关闭</button>
            </div>
            <div className={styles.formGrid}>
              <label className={styles.fieldWide}>
                <span className={styles.label}>当前密钥</span>
                <input className={styles.input} type="password" value={adminKeyChangeDraft.currentKey} onChange={(event) => setAdminKeyChangeDraft({ ...adminKeyChangeDraft, currentKey: event.target.value })} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>新密钥</span>
                <input className={styles.input} type="password" value={adminKeyChangeDraft.newKey} onChange={(event) => setAdminKeyChangeDraft({ ...adminKeyChangeDraft, newKey: event.target.value })} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>确认新密钥</span>
                <input className={styles.input} type="password" value={adminKeyChangeDraft.confirmKey} onChange={(event) => setAdminKeyChangeDraft({ ...adminKeyChangeDraft, confirmKey: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') void handleRotateAdminKey() }} />
              </label>
            </div>
            <div className={styles.dialogActions}>
              <button type="button" className={styles.ghostButton} disabled={saving} onClick={() => { setShowAdminKeyDialog(false); setAdminKeyChangeDraft(emptyAdminKeyChangeDraft()) }}>取消</button>
              <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleRotateAdminKey()}>保存新密钥</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
