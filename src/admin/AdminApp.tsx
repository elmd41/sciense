import { useEffect, useState } from 'react'

import {
  ApiError,
  activateTtsProfile,
  deleteQuestion,
  generateAiQuestions,
  getStoredAdminKey,
  getAdminBootstrap,
  importDefaultQuestions,
  saveQuestion,
  saveTtsProfile,
  setStoredAdminKey,
  synthesizeTtsPreview,
} from '../lib/ai'
import type {
  AdminBootstrap,
  AiQuestionGenerationRequest,
  ManagedTtsProfile,
  QuestionBankItem,
  TtsGenerationRecord,
} from '../types/game'
import styles from './AdminApp.module.css'

type QuestionDraft = Omit<QuestionBankItem, 'id' | 'createdAt' | 'updatedAt'>
type TtsProfileDraft = Omit<ManagedTtsProfile, 'id' | 'createdAt' | 'updatedAt'>
type QuestionGeneratorDraft = AiQuestionGenerationRequest

const stageTagLabels: Record<string, string> = {
  'phase-1': '第一关',
  'phase-2': '第二关',
  'phase-3': '第三关',
  global: '通用题库',
}

const standardStageTags = ['phase-1', 'phase-2', 'phase-3', 'global'] as const

const rewardTypeLabels: Record<string, string> = {
  mixed: '自动混合',
  weapon: '武器升级',
  shield: '恢复生命',
  overdrive: '触发过载',
}

const languageTypeLabels: Record<string, string> = {
  Chinese: '中文',
  English: '英文',
}

const ttsRecordSourceLabels: Record<string, string> = {
  live: '实时生成',
  fallback: '保底生成',
}

const emptyQuestionDraft = (): QuestionDraft => ({
  code: '',
  topic: '',
  prompt: '',
  choices: [
    { id: 'option-a', label: '', tag: '' },
    { id: 'option-b', label: '', tag: '' },
    { id: 'option-c', label: '', tag: '' },
  ],
  correctId: 'option-a',
  rewardType: 'weapon',
  rewardValue: 1,
  correctInsight: '',
  wrongExplanation: '',
  stageTag: 'global',
  difficultyTag: 'core',
  priority: 0,
  isActive: true,
  source: 'manual',
})

const emptyProfileDraft = (): TtsProfileDraft => ({
  name: '新建音色',
  provider: 'dashscope',
  model: 'qwen3-tts-flash',
  voice: 'Cherry',
  languageType: 'Chinese',
  instructions: '',
  promptOptimize: false,
  outputFormat: 'wav',
  isActive: false,
})

const emptyGeneratorDraft = (): QuestionGeneratorDraft => ({
  count: 3,
  stageTag: 'phase-1',
  difficultyTag: 'core',
  rewardType: 'mixed',
  topicHint: '',
})

export function AdminApp() {
  const [bootstrap, setBootstrap] = useState<AdminBootstrap | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('管理端正在同步数据库。')
  const [adminUnlocked, setAdminUnlocked] = useState(Boolean(getStoredAdminKey()))
  const [adminKeyDraft, setAdminKeyDraft] = useState(getStoredAdminKey())
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | 'new'>('new')
  const [selectedProfileId, setSelectedProfileId] = useState<number | 'new'>('new')
  const [questionDraft, setQuestionDraft] = useState<QuestionDraft>(emptyQuestionDraft())
  const [profileDraft, setProfileDraft] = useState<TtsProfileDraft>(emptyProfileDraft())
  const [generatorDraft, setGeneratorDraft] = useState<QuestionGeneratorDraft>(emptyGeneratorDraft())
  const [previewText, setPreviewText] = useState('欢迎来到科技馆，请准备进入 AI 星舰馆长挑战站。')
  const [previewRecord, setPreviewRecord] = useState<TtsGenerationRecord | null>(null)

  async function loadAdmin(preferredQuestionId?: number | 'new', preferredProfileId?: number | 'new') {
    if (!getStoredAdminKey()) {
      setBootstrap(null)
      setLoading(false)
      setMessage('请输入管理密钥以解锁管理端。')
      return
    }

    setLoading(true)
    try {
      const data = await getAdminBootstrap()
      setBootstrap(data)

      const nextQuestionId =
        preferredQuestionId === undefined
          ? data.questions[0]?.id ?? 'new'
          : preferredQuestionId
      const nextProfileId =
        preferredProfileId === undefined
          ? data.activeTtsProfile?.id ?? data.ttsProfiles[0]?.id ?? 'new'
          : preferredProfileId

      setSelectedQuestionId(nextQuestionId)
      setSelectedProfileId(nextProfileId)

      const selectedQuestion =
        nextQuestionId === 'new' ? null : data.questions.find((item) => item.id === nextQuestionId) ?? null
      setQuestionDraft(
        selectedQuestion
          ? {
              code: selectedQuestion.code,
              topic: selectedQuestion.topic,
              prompt: selectedQuestion.prompt,
              choices: selectedQuestion.choices.map((choice) => ({ ...choice })),
              correctId: selectedQuestion.correctId,
              rewardType: selectedQuestion.rewardType,
              rewardValue: selectedQuestion.rewardValue,
              correctInsight: selectedQuestion.correctInsight,
              wrongExplanation: selectedQuestion.wrongExplanation,
              stageTag: selectedQuestion.stageTag,
              difficultyTag: selectedQuestion.difficultyTag,
              priority: selectedQuestion.priority,
              isActive: selectedQuestion.isActive,
              source: selectedQuestion.source,
            }
          : emptyQuestionDraft(),
      )

      const selectedProfile =
        nextProfileId === 'new' ? null : data.ttsProfiles.find((item) => item.id === nextProfileId) ?? null
      setProfileDraft(
        selectedProfile
          ? {
              name: selectedProfile.name,
              provider: selectedProfile.provider,
              model: selectedProfile.model,
              voice: selectedProfile.voice,
              languageType: selectedProfile.languageType,
              instructions: selectedProfile.instructions,
              promptOptimize: selectedProfile.promptOptimize,
              outputFormat: selectedProfile.outputFormat,
              isActive: selectedProfile.isActive,
            }
          : emptyProfileDraft(),
      )
      setMessage('管理端已同步最新数据库状态。')
    } catch (error) {
      setBootstrap(null)
      if (error instanceof ApiError && error.status === 401) {
        setStoredAdminKey('')
        setAdminUnlocked(false)
        setMessage('管理密钥无效，请重新输入。')
      } else if (error instanceof ApiError && error.status === 503) {
        setMessage('后端未配置 ADMIN_API_KEY，管理端暂不可用。')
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
      setMessage('请输入管理密钥以解锁管理端。')
      return
    }

    void loadAdmin()
  }, [adminUnlocked])

  const activeQuestion = selectedQuestionId === 'new'
    ? null
    : bootstrap?.questions.find((item) => item.id === selectedQuestionId) ?? null
  const activeProfile = selectedProfileId === 'new'
    ? null
    : bootstrap?.ttsProfiles.find((item) => item.id === selectedProfileId) ?? null
  const questionStageTagSelectValue = standardStageTags.includes(questionDraft.stageTag as typeof standardStageTags[number])
    ? questionDraft.stageTag
    : '__custom__'

  function formatStageTag(stageTag: string) {
    return stageTagLabels[stageTag] ?? stageTag
  }

  function formatRewardType(rewardType: string) {
    return rewardTypeLabels[rewardType] ?? rewardType
  }

  function formatLanguageType(languageType: string) {
    return languageTypeLabels[languageType] ?? languageType
  }

  function formatTtsRecordSource(source: string) {
    return ttsRecordSourceLabels[source] ?? source
  }

  function handleUnlockAdmin() {
    const nextKey = adminKeyDraft.trim()
    if (!nextKey) {
      setMessage('请输入管理密钥。')
      return
    }

    setStoredAdminKey(nextKey)
    setAdminUnlocked(true)
    setMessage('管理端正在同步数据库。')
  }

  function handleResetAdminKey() {
    setStoredAdminKey('')
    setAdminUnlocked(false)
    setBootstrap(null)
    setAdminKeyDraft('')
    setMessage('请输入管理密钥以解锁管理端。')
  }

  function openQuestionEditor(question: QuestionBankItem | null) {
    if (!question) {
      setSelectedQuestionId('new')
      setQuestionDraft(emptyQuestionDraft())
      return
    }

    setSelectedQuestionId(question.id)
    setQuestionDraft({
      code: question.code,
      topic: question.topic,
      prompt: question.prompt,
      choices: question.choices.map((choice) => ({ ...choice })),
      correctId: question.correctId,
      rewardType: question.rewardType,
      rewardValue: question.rewardValue,
      correctInsight: question.correctInsight,
      wrongExplanation: question.wrongExplanation,
      stageTag: question.stageTag,
      difficultyTag: question.difficultyTag,
      priority: question.priority,
      isActive: question.isActive,
      source: question.source,
    })
  }

  function openProfileEditor(profile: ManagedTtsProfile | null) {
    if (!profile) {
      setSelectedProfileId('new')
      setProfileDraft(emptyProfileDraft())
      return
    }

    setSelectedProfileId(profile.id)
    setProfileDraft({
      name: profile.name,
      provider: profile.provider,
      model: profile.model,
      voice: profile.voice,
      languageType: profile.languageType,
      instructions: profile.instructions,
      promptOptimize: profile.promptOptimize,
      outputFormat: profile.outputFormat,
      isActive: profile.isActive,
    })
  }

  async function handleSaveQuestion() {
    const normalizedChoiceIds = questionDraft.choices.map((choice) => choice.id.trim())
    if (normalizedChoiceIds.some((choiceId) => !choiceId)) {
      setMessage('保存题目前请填写每个选项的唯一 id。')
      return
    }

    if (new Set(normalizedChoiceIds).size !== normalizedChoiceIds.length) {
      setMessage('选项 id 不能重复，请先调整后再保存。')
      return
    }

    setSaving(true)
    try {
      const saved = await saveQuestion(questionDraft, selectedQuestionId === 'new' ? undefined : selectedQuestionId)
      setMessage(`题目“${saved.topic}”已保存。`)
      await loadAdmin(saved.id, selectedProfileId)
    } catch (error) {
      setMessage(`保存题目失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteQuestion() {
    if (selectedQuestionId === 'new') {
      return
    }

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
      if (result.questions[0]) {
        openQuestionEditor(result.questions[0])
      }
      setMessage(
        result.inserted > 0
          ? `AI 已生成并入库 ${result.inserted} 题，跳过重复题 ${result.skippedDuplicates} 题。`
          : `本次没有写入新题，检测到重复题 ${result.skippedDuplicates} 题。请换个主题再试。`,
      )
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
      const saved = await saveTtsProfile(profileDraft, selectedProfileId === 'new' ? undefined : selectedProfileId)
      setMessage(`音色配置“${saved.name}”已保存。`)
      await loadAdmin(selectedQuestionId, saved.id)
    } catch (error) {
      setMessage(`保存音色失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleActivateProfile() {
    if (selectedProfileId === 'new') {
      return
    }

    setSaving(true)
    try {
      const profile = await activateTtsProfile(selectedProfileId)
      setMessage(`已启用音色：${profile.name}`)
      await loadAdmin(selectedQuestionId, profile.id)
    } catch (error) {
      setMessage(`启用音色失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  async function handlePreviewTts() {
    setSaving(true)
    try {
      const record = await synthesizeTtsPreview(
        previewText,
        selectedProfileId === 'new' ? undefined : selectedProfileId,
        'admin-preview',
      )
      setPreviewRecord(record)
      setMessage(record.cached ? '已命中本地音频缓存。' : '已生成新的阿里 TTS 语音文件。')
      await loadAdmin(selectedQuestionId, selectedProfileId)
    } catch (error) {
      setMessage(`生成语音失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setSaving(false)
    }
  }

  if (!adminUnlocked) {
    return (
      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <div className={styles.brand}>
            <div className={styles.eyebrow}>科普控制台</div>
            <h1 className={styles.title}>展项管理端</h1>
            <p className={styles.subtitle}>管理页现在需要单独的后台密钥。</p>
          </div>

          <div className={styles.navButtons}>
            <button type="button" className={styles.primaryButton} onClick={() => (window.location.href = '/')}>
              返回游戏端
            </button>
          </div>

          <div className={styles.sidebarSection}>
            <div className={styles.eyebrow}>状态</div>
            <div className={styles.empty}>{message}</div>
          </div>
        </aside>

        <main className={styles.main}>
          <div className={styles.content}>
            <section className={styles.panel}>
              <div>
                <h2 className={styles.panelTitle}>输入管理密钥</h2>
                <div className={styles.muted}>请使用 `.env` 中配置的 `ADMIN_API_KEY` 解锁题库和 TTS 管理。</div>
              </div>

              <label className={styles.fieldWide}>
                <span className={styles.label}>管理密钥</span>
                <input
                  className={styles.input}
                  type="password"
                  value={adminKeyDraft}
                  onChange={(event) => setAdminKeyDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      handleUnlockAdmin()
                    }
                  }}
                />
              </label>

              <div className={styles.rowWrap}>
                <button type="button" className={styles.primaryButton} onClick={handleUnlockAdmin}>
                  解锁管理端
                </button>
                <button type="button" className={styles.ghostButton} onClick={handleResetAdminKey}>
                  清空密钥
                </button>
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
          <p className={styles.subtitle}>题库、语音和游戏内容在这里统一管理。</p>
        </div>

        <div className={styles.navButtons}>
          <button type="button" className={styles.primaryButton} onClick={() => (window.location.href = '/')}>
            返回游戏端
          </button>
          <button type="button" className={styles.ghostButton} onClick={handleResetAdminKey}>
            更换管理密钥
          </button>
          <button type="button" className={styles.ghostButton} onClick={() => void loadAdmin(selectedQuestionId, selectedProfileId)}>
            刷新管理数据
          </button>
        </div>

        <div className={styles.stats}>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>题库种子</div>
            <div className={styles.statValue}>{bootstrap?.activeQuestionCount ?? 0}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>当前音色</div>
            <div className={styles.statValue}>{bootstrap?.activeTtsProfile?.voice ?? '浏览器朗读'}</div>
          </div>
        </div>

        <div className={styles.sidebarSection}>
          <div className={styles.eyebrow}>状态</div>
          <div className={styles.empty}>
            {loading ? <span className={styles.spinner} /> : null}
            <div style={{ marginTop: loading ? 12 : 0 }}>{message}</div>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.toolbar}>
          <div>
            <h2 className={styles.toolbarTitle}>题库管理 + 阿里 TTS 管理</h2>
            <p className={styles.toolbarHint}>改完题库后，游戏重新进入就会拉取新的 15 题种子；改完音色后，讲解会优先走远端语音。</p>
          </div>
          <div className={styles.row}>
            {saving ? <span className={styles.spinner} /> : null}
            <span className={styles.badge}>{bootstrap?.activeTtsProfile ? `已启用 ${bootstrap.activeTtsProfile.name}` : '未启用远端语音'}</span>
            <span className={styles.badgeSoft}>{bootstrap?.questions.length ?? 0} 条题目</span>
          </div>
        </header>

        <section className={styles.content}>
          <div className={styles.column}>
            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <div>
                  <h3 className={styles.panelTitle}>AI 出题</h3>
                  <div className={styles.muted}>让 AI 直接生成并写入题库；后端会自动跳过与现有题库重复的题。</div>
                </div>
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>关卡标签</span>
                  <select className={styles.select} value={generatorDraft.stageTag} onChange={(event) => setGeneratorDraft({ ...generatorDraft, stageTag: event.target.value })}>
                    <option value="phase-1">第一关</option>
                    <option value="phase-2">第二关</option>
                    <option value="phase-3">第三关</option>
                    <option value="global">通用题库</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>生成数量</span>
                  <input className={styles.input} type="number" min={1} max={8} value={generatorDraft.count} onChange={(event) => setGeneratorDraft({ ...generatorDraft, count: Math.min(8, Math.max(1, Number(event.target.value) || 1)) })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>难度标签</span>
                  <input className={styles.input} value={generatorDraft.difficultyTag} onChange={(event) => setGeneratorDraft({ ...generatorDraft, difficultyTag: event.target.value })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>奖励偏好</span>
                  <select className={styles.select} value={generatorDraft.rewardType} onChange={(event) => setGeneratorDraft({ ...generatorDraft, rewardType: event.target.value as QuestionGeneratorDraft['rewardType'] })}>
                    <option value="mixed">自动混合</option>
                    <option value="weapon">武器升级</option>
                    <option value="shield">恢复生命</option>
                    <option value="overdrive">触发过载</option>
                  </select>
                </label>
                <label className={styles.fieldWide}>
                  <span className={styles.label}>主题提示</span>
                  <textarea className={styles.textarea} value={generatorDraft.topicHint} onChange={(event) => setGeneratorDraft({ ...generatorDraft, topicHint: event.target.value })} placeholder="例如：太空、能源、材料、机器人、声音、力学。留空时由 AI 自行选择。" />
                </label>
              </div>

              <div className={styles.rowWrap}>
                <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleGenerateQuestions()}>
                  AI 生成并入库
                </button>
                <button type="button" className={styles.ghostButton} disabled={saving} onClick={() => setGeneratorDraft(emptyGeneratorDraft())}>
                  重置生成条件
                </button>
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <div>
                  <h3 className={styles.panelTitle}>题库列表</h3>
                  <div className={styles.muted}>管理进入游戏题库轮询的核心知识种子。</div>
                </div>
                <div className={styles.row}>
                  <button type="button" className={styles.smallButton} disabled={saving} onClick={() => openQuestionEditor(null)}>
                    新建题目
                  </button>
                  <button type="button" className={styles.smallButton} disabled={saving} onClick={() => void handleImportDefaults()}>
                    补齐默认 15 题
                  </button>
                </div>
              </div>

              <div className={styles.list}>
                {bootstrap?.questions.map((question) => (
                  <div
                    key={question.id}
                    className={`${styles.listItem} ${question.id === selectedQuestionId ? styles.listItemActive : ''}`}
                    onClick={() => openQuestionEditor(question)}
                    >
                    <div className={styles.listTitle}>{question.topic}</div>
                    <div className={styles.muted}>{question.prompt}</div>
                    <div className={styles.listMeta}>
                      <span className={styles.badge}>{formatRewardType(question.rewardType)}</span>
                      <span className={styles.badgeWarm}>{formatStageTag(question.stageTag)}</span>
                      <span className={styles.badgeSoft}>{question.isActive ? '启用中' : '已停用'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <div>
                  <h3 className={styles.panelTitle}>{activeQuestion ? `编辑题目 #${activeQuestion.id}` : '创建新题目'}</h3>
                  <div className={styles.muted}>正确答案、奖励类型和讲解都从这里控制。</div>
                </div>
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>题目标识</span>
                  <input className={styles.input} value={questionDraft.code} onChange={(event) => setQuestionDraft({ ...questionDraft, code: event.target.value })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>主题</span>
                  <input className={styles.input} value={questionDraft.topic} onChange={(event) => setQuestionDraft({ ...questionDraft, topic: event.target.value })} />
                </label>
                <label className={styles.fieldWide}>
                  <span className={styles.label}>题面</span>
                  <input className={styles.input} value={questionDraft.prompt} onChange={(event) => setQuestionDraft({ ...questionDraft, prompt: event.target.value })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>阶段标签</span>
                  <select
                    className={styles.select}
                    value={questionStageTagSelectValue}
                    onChange={(event) => {
                      const nextValue = event.target.value
                      setQuestionDraft({
                        ...questionDraft,
                        stageTag: nextValue === '__custom__' ? questionDraft.stageTag : nextValue,
                      })
                    }}
                  >
                    <option value="phase-1">第一关</option>
                    <option value="phase-2">第二关</option>
                    <option value="phase-3">第三关</option>
                    <option value="global">通用题库</option>
                    <option value="__custom__">自定义标签</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>优先级</span>
                  <input className={styles.input} type="number" value={questionDraft.priority} onChange={(event) => setQuestionDraft({ ...questionDraft, priority: Number(event.target.value) || 0 })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>奖励类型</span>
                  <select className={styles.select} value={questionDraft.rewardType} onChange={(event) => setQuestionDraft({ ...questionDraft, rewardType: event.target.value as QuestionDraft['rewardType'] })}>
                    <option value="weapon">武器升级</option>
                    <option value="shield">恢复生命</option>
                    <option value="overdrive">触发过载</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>奖励值</span>
                  <input className={styles.input} type="number" value={questionDraft.rewardValue} onChange={(event) => setQuestionDraft({ ...questionDraft, rewardValue: Number(event.target.value) || 1 })} />
                </label>
                {questionStageTagSelectValue === '__custom__' ? (
                  <label className={styles.fieldWide}>
                    <span className={styles.label}>自定义阶段标签</span>
                    <input className={styles.input} value={questionDraft.stageTag} onChange={(event) => setQuestionDraft({ ...questionDraft, stageTag: event.target.value })} />
                  </label>
                ) : (
                  <div className={styles.fieldWide}>
                    <span className={styles.label}>当前阶段显示</span>
                    <div className={styles.muted}>{formatStageTag(questionDraft.stageTag)}</div>
                  </div>
                )}
              </div>

              <div className={styles.choiceGrid}>
                {questionDraft.choices.map((choice, index) => (
                  <div key={`choice-slot-${index}`} className={styles.choiceCard}>
                    <div className={styles.label}>选项 {index + 1}</div>
                    <input
                      className={styles.input}
                      value={choice.id}
                      onChange={(event) => {
                        const choices = questionDraft.choices.slice()
                        choices[index] = { ...choice, id: event.target.value }
                        setQuestionDraft({ ...questionDraft, choices })
                      }}
                    />
                    <input
                      className={styles.input}
                      placeholder="显示文案"
                      value={choice.label}
                      onChange={(event) => {
                        const choices = questionDraft.choices.slice()
                        choices[index] = { ...choice, label: event.target.value }
                        setQuestionDraft({ ...questionDraft, choices })
                      }}
                    />
                    <input
                      className={styles.input}
                      placeholder="短标签"
                      value={choice.tag ?? ''}
                      onChange={(event) => {
                        const choices = questionDraft.choices.slice()
                        choices[index] = { ...choice, tag: event.target.value }
                        setQuestionDraft({ ...questionDraft, choices })
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>正确答案</span>
                  <select className={styles.select} value={questionDraft.correctId} onChange={(event) => setQuestionDraft({ ...questionDraft, correctId: event.target.value })}>
                    {questionDraft.choices.map((choice, index) => (
                      <option key={`correct-option-${index}`} value={choice.id}>
                        {choice.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>启用状态</span>
                  <select className={styles.select} value={questionDraft.isActive ? 'true' : 'false'} onChange={(event) => setQuestionDraft({ ...questionDraft, isActive: event.target.value === 'true' })}>
                    <option value="true">启用</option>
                    <option value="false">停用</option>
                  </select>
                </label>
                <label className={styles.fieldWide}>
                  <span className={styles.label}>答对补充</span>
                  <textarea className={styles.textarea} value={questionDraft.correctInsight} onChange={(event) => setQuestionDraft({ ...questionDraft, correctInsight: event.target.value })} />
                </label>
                <label className={styles.fieldWide}>
                  <span className={styles.label}>答错讲解</span>
                  <textarea className={styles.textarea} value={questionDraft.wrongExplanation} onChange={(event) => setQuestionDraft({ ...questionDraft, wrongExplanation: event.target.value })} />
                </label>
              </div>

              <div className={styles.splitActions}>
                <div className={styles.rowWrap}>
                  <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSaveQuestion()}>
                    保存题目
                  </button>
                  <button type="button" className={styles.ghostButton} disabled={saving} onClick={() => openQuestionEditor(null)}>
                    新建空白题
                  </button>
                </div>
                <button type="button" className={styles.dangerButton} disabled={saving || selectedQuestionId === 'new'} onClick={() => void handleDeleteQuestion()}>
                  删除当前题目
                </button>
              </div>
            </section>
          </div>

          <div className={styles.column}>
            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <div>
                  <h3 className={styles.panelTitle}>阿里 TTS 配置</h3>
                  <div className={styles.muted}>当前默认接入 DashScope Qwen-TTS，可切语音、模型和讲解指令。</div>
                </div>
                <button type="button" className={styles.smallButton} disabled={saving} onClick={() => openProfileEditor(null)}>
                  新建音色
                </button>
              </div>

              <div className={styles.list}>
                {bootstrap?.ttsProfiles.map((profile) => (
                  <div
                    key={profile.id}
                    className={`${styles.listItem} ${profile.id === selectedProfileId ? styles.listItemActive : ''}`}
                    onClick={() => openProfileEditor(profile)}
                  >
                    <div className={styles.listTitle}>{profile.name}</div>
                    <div className={styles.muted}>
                      {profile.model} · {profile.voice}
                    </div>
                    <div className={styles.listMeta}>
                      <span className={styles.badge}>{formatLanguageType(profile.languageType)}</span>
                      <span className={styles.badgeWarm}>{profile.outputFormat}</span>
                      {profile.isActive ? <span className={styles.badgeSoft}>已启用</span> : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>名称</span>
                  <input className={styles.input} value={profileDraft.name} onChange={(event) => setProfileDraft({ ...profileDraft, name: event.target.value })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>模型</span>
                  <select className={styles.select} value={profileDraft.model} onChange={(event) => setProfileDraft({ ...profileDraft, model: event.target.value })}>
                    <option value="qwen3-tts-flash">qwen3-tts-flash</option>
                    <option value="qwen3-tts-instruct-flash">qwen3-tts-instruct-flash</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>音色</span>
                  <input className={styles.input} value={profileDraft.voice} onChange={(event) => setProfileDraft({ ...profileDraft, voice: event.target.value })} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>语言</span>
                  <select className={styles.select} value={profileDraft.languageType} onChange={(event) => setProfileDraft({ ...profileDraft, languageType: event.target.value })}>
                    <option value="Chinese">中文</option>
                    <option value="English">英文</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>输出格式</span>
                  <select className={styles.select} value={profileDraft.outputFormat} onChange={(event) => setProfileDraft({ ...profileDraft, outputFormat: event.target.value })}>
                    <option value="wav">wav</option>
                    <option value="mp3">mp3</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>启用优化</span>
                  <select className={styles.select} value={profileDraft.promptOptimize ? 'true' : 'false'} onChange={(event) => setProfileDraft({ ...profileDraft, promptOptimize: event.target.value === 'true' })}>
                    <option value="false">关闭</option>
                    <option value="true">开启</option>
                  </select>
                </label>
                <label className={styles.fieldWide}>
                  <span className={styles.label}>讲解指令</span>
                  <textarea className={styles.textarea} value={profileDraft.instructions} onChange={(event) => setProfileDraft({ ...profileDraft, instructions: event.target.value })} placeholder="例如：用亲切、像馆长的语气朗读，不要太快。" />
                </label>
              </div>

              <div className={styles.rowWrap}>
                {bootstrap?.voicePresets.map((voice) => (
                  <button key={voice.value} type="button" className={styles.smallButton} onClick={() => setProfileDraft({ ...profileDraft, voice: voice.value })}>
                    {voice.label}
                  </button>
                ))}
              </div>

              <div className={styles.splitActions}>
                <div className={styles.rowWrap}>
                  <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handleSaveProfile()}>
                    保存音色
                  </button>
                  <button type="button" className={styles.ghostButton} disabled={saving || selectedProfileId === 'new'} onClick={() => void handleActivateProfile()}>
                    设为当前音色
                  </button>
                </div>
                <span className={styles.badgeWarm}>
                  {activeProfile?.isActive ? '当前启用中' : '尚未启用'}
                </span>
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelTitleRow}>
                <div>
                  <h3 className={styles.panelTitle}>TTS 试听与缓存</h3>
                  <div className={styles.muted}>这里生成的音频会落地到本地缓存，游戏端命中后可直接复用。</div>
                </div>
              </div>

              <label className={styles.fieldWide}>
                <span className={styles.label}>试听文本</span>
                <textarea className={styles.textarea} value={previewText} onChange={(event) => setPreviewText(event.target.value)} />
              </label>

              <div className={styles.rowWrap}>
                <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => void handlePreviewTts()}>
                  生成试听语音
                </button>
                {previewRecord ? <span className={styles.badge}>{previewRecord.cached ? '缓存命中' : '新生成'}</span> : null}
              </div>

              {previewRecord ? (
                <div className={styles.audioCard}>
                  <div className={styles.audioTitle}>
                    {previewRecord.profile?.name ?? bootstrap?.activeTtsProfile?.name ?? '当前音色'}
                  </div>
                  <div className={styles.muted}>
                    {previewRecord.characters} 字符 · {previewRecord.providerMode === 'remote' ? '阿里 TTS' : '浏览器 TTS'}
                  </div>
                  <audio controls src={previewRecord.assetUrl} style={{ width: '100%', marginTop: 12 }} />
                </div>
              ) : null}

              <div className={styles.historyList}>
                {bootstrap?.ttsGenerations.length ? (
                  bootstrap.ttsGenerations.map((item) => (
                    <div key={item.id} className={styles.historyItem}>
                      <div className={styles.listTitle}>{item.contextTag}</div>
                      <div className={styles.muted}>{item.text}</div>
                      <div className={styles.listMeta}>
                        <span className={styles.badge}>{item.characters} 字</span>
                        <span className={styles.badgeWarm}>{formatTtsRecordSource(item.source)}</span>
                        <span className={styles.badgeSoft}>{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                      <audio controls src={item.assetUrl} style={{ width: '100%', marginTop: 12 }} />
                    </div>
                  ))
                ) : (
                  <div className={styles.empty}>还没有语音缓存记录。先生成一次试听语音。</div>
                )}
              </div>
            </section>
          </div>
        </section>
      </main>
    </div>
  )
}
