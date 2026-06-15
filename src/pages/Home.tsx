import { useCallback, useEffect, useRef } from 'react'
import TextInput from '../components/TextInput'
import PlatformSelector from '../components/PlatformSelector'
import ToneAdjuster from '../components/ToneAdjuster'
import RewriteModeSelector from '../components/RewriteModeSelector'
import { REWRITE_MODE_OPTIONS } from '../shared/constants'
import ResultPanel from '../components/ResultPanel'
import AuditReportModal from '../components/AuditReport'
import { useInputStore } from '../stores/inputStore'
import { useResultStore } from '../stores/resultStore'
import { useAppStore } from '../stores/appStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useHistoryStore } from '../stores/historyStore'
import { humanizeContent } from '../services/ai'
import PipelineProgress from '../components/PipelineProgress'
import { useProgressStore } from '../stores/progressStore'
import { saveTask, updateTask } from '../services/tasks'
import { cancelActiveRun } from '../services/ai'
import type { ProgressEvent, StageName, TaskRecord } from '../shared/types'

interface HomeProps {
  recoveredTask?: TaskRecord | null
}

export default function Home({ recoveredTask }: HomeProps) {
  const { text, platform, tone, rewriteMode, setPlatform, setTone, setRewriteMode } = useInputStore()
  const { result, setResult } = useResultStore()
  const progress = useProgressStore()
  const { isLoading, setLoading, setError } = useAppStore()
  const { apiProfiles, activeProfileId, defaultPlatform, defaultTone, defaultRewriteMode } = useSettingsStore()
  const { addEntry } = useHistoryStore()

  const activeProfile = apiProfiles.find((p) => p.id === activeProfileId)
  const activeRewriteMode = REWRITE_MODE_OPTIONS.find((o) => o.value === rewriteMode)
  const abortControllerRef = useRef<AbortController | null>(null)
  const resumedTaskIdRef = useRef<string | null>(null)

  // 初始同步：将设置中的默认值应用到首页输入
  useEffect(() => {
    if (platform === 'twitter' && defaultPlatform !== 'twitter') {
      setPlatform(defaultPlatform)
    }
    if (!tone && defaultTone) {
      setTone(defaultTone)
    }
    if (rewriteMode === 'light' && defaultRewriteMode !== 'light') {
      setRewriteMode(defaultRewriteMode)
    }
  }, [])

  // 实时订阅：设置默认值变化时，若首页仍使用旧默认值则自动更新
  useEffect(() => {
    const unsubscribe = useSettingsStore.subscribe((state, prevState) => {
      if (state.defaultPlatform !== prevState.defaultPlatform) {
        const input = useInputStore.getState()
        if (input.platform === prevState.defaultPlatform) {
          input.setPlatform(state.defaultPlatform)
        }
      }
      if (state.defaultTone !== prevState.defaultTone) {
        const input = useInputStore.getState()
        if (!input.tone || input.tone === prevState.defaultTone) {
          input.setTone(state.defaultTone)
        }
      }
      if (state.defaultRewriteMode !== prevState.defaultRewriteMode) {
        const input = useInputStore.getState()
        if (input.rewriteMode === prevState.defaultRewriteMode) {
          input.setRewriteMode(state.defaultRewriteMode)
        }
      }
    })
    return unsubscribe
  }, [])

  const runHumanizeTask = useCallback(async (task?: TaskRecord) => {
    // 取消进行中的任务
    if (!task && isLoading && abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
      cancelActiveRun()
      progress.reset()
      setLoading(false)
      setError(null)
      return
    }

    const taskInput = task?.input ?? { text, platform, tone, rewriteMode, model: activeProfile?.model }
    const sourceText = taskInput.text

    if (!sourceText.trim()) {
      setError('请输入需要处理的文本')
      return
    }

    if (!activeProfile) {
      setError('请先配置 API Key')
      return
    }

    const taskId = task?.taskId ?? crypto.randomUUID()
    const controller = new AbortController()
    abortControllerRef.current = controller

    // 初始化进度
    progress.startPipeline(taskId)
    for (const stage of task?.stagesCompleted ?? []) {
      progress.setStageCompleted(stage, 0)
    }
    if (task?.currentStage) {
      progress.setStageRunning(task.currentStage)
    }
    setLoading(true)
    setError(null)

    // 创建任务记录到 IndexedDB
    if (!task) {
      await saveTask({
        taskId,
        input: { ...taskInput, model: activeProfile.model },
        status: 'running',
        currentStage: 'detect',
        stagesCompleted: [],
        result: null,
        error: null,
        startedAt: Date.now(),
        completedAt: null,
      })
    }

    // 进度回调：更新 progressStore + IndexedDB
    const onProgress = (event: ProgressEvent) => {
      if (event.status === 'running') {
        progress.setStageRunning(event.stage)
      } else {
        progress.setStageCompleted(event.stage, event.elapsed)
      }
      // 异步更新 IndexedDB（不阻塞 pipeline）
      const storeState = useProgressStore.getState()
      const completed = (Object.keys(storeState.stages) as StageName[]).filter(
        (s) => storeState.stages[s] === 'completed'
      )
      updateTask(taskId, {
        currentStage: event.stage,
        stagesCompleted: completed,
      }).catch(() => {})
    }

    try {
      const res = await humanizeContent(
        { ...taskInput, model: activeProfile.model },
        activeProfile.apiKey,
        activeProfile.provider,
        activeProfile.model,
        controller.signal,
        onProgress,
        taskId,
        activeProfile.customApiUrl,
      )

      if (!controller.signal.aborted) {
        setResult(res, sourceText)
        await addEntry({
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          input: { ...taskInput, model: activeProfile.model },
          output: res,
        })
        await updateTask(taskId, {
          status: 'completed',
          result: res,
          completedAt: Date.now(),
        })
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        await updateTask(taskId, {
          status: 'cancelled',
          completedAt: Date.now(),
        })
        return
      }
      const errMsg = err instanceof Error ? (err.message || '未知错误') : '处理失败'
      setError(errMsg)
      await updateTask(taskId, {
        status: 'failed',
        error: errMsg,
        completedAt: Date.now(),
      })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setLoading(false)
      // 保留进度显示 1.5 秒后清除
      setTimeout(() => progress.reset(), 1500)
    }
  }, [text, platform, tone, rewriteMode, activeProfile, isLoading, setResult, setLoading, setError, addEntry, progress])

  useEffect(() => {
    if (!recoveredTask || resumedTaskIdRef.current === recoveredTask.taskId) return
    resumedTaskIdRef.current = recoveredTask.taskId

    useInputStore.getState().setText(recoveredTask.input.text)
    setPlatform(recoveredTask.input.platform)
    setTone(recoveredTask.input.tone ?? '')
    setRewriteMode(recoveredTask.input.rewriteMode ?? 'light')
    runHumanizeTask(recoveredTask)
  }, [recoveredTask, runHumanizeTask, setPlatform, setTone, setRewriteMode])

  const handleRun = useCallback(() => {
    runHumanizeTask()
  }, [runHumanizeTask])

  return (
    <div className="page-content">
      {/* Hero */}
      <section className="hero">
        <h1>让 AI 文案像真人写的</h1>
        <p>智能去除 AI 生成痕迹，调整语气和风格，让你的内容在任何平台上都自然流畅。</p>
      </section>

      {/* Editor Card */}
      <section className="editor-card" data-od-id="editor">
        {/* Toolbar */}
        <div className="editor-toolbar">
          <div className="editor-tab active">输入文案</div>
        </div>

        {/* Text Input */}
        <div className="editor-body">
          <TextInput />
        </div>

        {/* Controls Grid */}
        <div className="controls">
          <PlatformSelector />
          <ToneAdjuster />
          <RewriteModeSelector />
          <div className="field">
            <label>模型</label>
            <div className="field-display">
              {activeProfile ? (
                <span>{activeProfile.provider} / {activeProfile.model}</span>
              ) : (
                <span className="text-muted-soft">未配置</span>
              )}
            </div>
          </div>
          <button
            onClick={handleRun}
            disabled={!isLoading && (!text.trim() || !activeProfile)}
            className={`btn-run ${
              isLoading
                ? 'btn-run-cancel'
                : ''
            }`}
          >
            {isLoading ? '取消处理' : '让文案更自然'}
          </button>
        </div>

        {/* 改写强度说明：独立成行，避免破坏下拉对齐 */}
        {activeRewriteMode && (
          <p className={`control-hint ${rewriteMode === 'deep' ? 'control-hint-warning' : ''}`}>
            {activeRewriteMode.description}
          </p>
        )}
      </section>

      {/* Loading */}
      {isLoading && (
        <PipelineProgress
          onCancel={() => {
            if (abortControllerRef.current) {
              abortControllerRef.current.abort()
              abortControllerRef.current = null
              cancelActiveRun()
              progress.reset()
              setLoading(false)
              setError(null)
            }
          }}
        />
      )}

      {/* Error */}
      <ErrorDisplay />

      {/* Results Card */}
      {result && <ResultPanel />}

      <AuditReportModal />
    </div>
  )
}

function ErrorDisplay() {
  const { error, setError } = useAppStore()
  if (!error) return null

  return (
    <div className="flex items-center justify-between px-5 py-3 mb-6 text-body-sm text-error bg-error/5 rounded-md border border-error/20">
      <span>{error}</span>
      <button
        onClick={() => setError(null)}
        className="p-1 rounded hover:bg-error/10 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}
