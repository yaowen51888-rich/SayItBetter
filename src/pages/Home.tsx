import { useCallback, useEffect, useRef } from 'react'
import TextInput from '../components/TextInput'
import PlatformSelector from '../components/PlatformSelector'
import ToneAdjuster from '../components/ToneAdjuster'
import RewriteModeSelector from '../components/RewriteModeSelector'
import { REWRITE_MODE_OPTIONS } from '../shared/constants'
import type { PlatformKey } from '../shared/constants'
import ResultPanel from '../components/ResultPanel'
import AuditReportModal from '../components/AuditReport'
import ComparePicker from '../components/ComparePicker'
import ComparePanel from '../components/ComparePanel'
import { useInputStore } from '../stores/inputStore'
import { useResultStore } from '../stores/resultStore'
import { useCompareStore } from '../stores/compareStore'
import { useAppStore } from '../stores/appStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useHistoryStore } from '../stores/historyStore'
import { humanizeContent } from '../services/ai'
import { runPlatformCompare } from '../services/compare'
import { buildAuthorStylePrompt } from '../services/humanize/author-style'
import PipelineProgress from '../components/PipelineProgress'
import { useProgressStore } from '../stores/progressStore'
import { saveTask, updateTask } from '../services/tasks'
import { cancelActiveRun } from '../services/ai'
import type { HumanizeInput, ProgressEvent, StageName, TaskRecord } from '../shared/types'

interface HomeProps {
  recoveredTask?: TaskRecord | null
}

export default function Home({ recoveredTask }: HomeProps) {
  const { text, platform, tone, rewriteMode, setPlatform, setTone, setRewriteMode, compareOpen, comparePlatforms } = useInputStore()
  const { result, setResult } = useResultStore()
  // legs 非空即表示当前展示的是一次对比运行
  const compareVisible = useCompareStore((state) => state.legs.length > 0)
  const progress = useProgressStore()
  const { isLoading, setLoading, setError } = useAppStore()
  const { apiProfiles, activeProfileId, defaultPlatform, defaultTone, defaultRewriteMode, authorSamples } = useSettingsStore()
  const { addEntry } = useHistoryStore()

  const activeProfile = apiProfiles.find((p) => p.id === activeProfileId)
  const activeRewriteMode = REWRITE_MODE_OPTIONS.find((o) => o.value === rewriteMode)
  const compareCount = comparePlatforms.length + 1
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

  /**
   * 组装一次改写的完整输入。作者文风随平台提取：同一份样本在不同平台下的约束不同
   * （例如平台禁用 emoji 时不再提 emoji 习惯）
   */
  const buildRunInput = useCallback(
    (target: PlatformKey): HumanizeInput => ({
      text,
      platform: target,
      tone,
      rewriteMode,
      model: activeProfile?.model,
      authorStyle: buildAuthorStylePrompt(authorSamples, target),
    }),
    [text, tone, rewriteMode, activeProfile, authorSamples],
  )

  /**
   * 多平台对比：各路并行、相互独立，结果进对比面板。
   * 不写入任务表——多路 running 任务无法在刷新后逐路恢复，留给刷新恢复逻辑只会误触发重跑
   */
  const runCompare = useCallback(
    async (targets: PlatformKey[]) => {
      if (!activeProfile) {
        setError('请先配置 API Key')
        return
      }

      const controller = new AbortController()
      abortControllerRef.current = controller
      setError(null)
      useResultStore.getState().setResult(null)

      // 先登记各路再进入 loading：两者同一次渲染内生效，管线进度条不会闪现
      const legInputs = targets.map(buildRunInput)
      const compare = useCompareStore.getState()
      compare.reset()
      compare.start(targets, text)
      setLoading(true)

      await runPlatformCompare(
        legInputs,
        (legInput) =>
          humanizeContent(
            legInput,
            activeProfile.apiKey,
            activeProfile.provider,
            activeProfile.model,
            controller.signal,
            undefined,
            undefined,
            activeProfile.customApiUrl,
          ),
        (legInput, outcome) => {
          compare.apply(legInput.platform, outcome)
          if (outcome.status === 'done') {
            addEntry({
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              input: legInput,
              output: outcome.result,
            }).catch(() => {})
          }
        },
      )

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setLoading(false)
    },
    [activeProfile, addEntry, buildRunInput, text, setLoading, setError],
  )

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

    const taskInput = task?.input ?? buildRunInput(platform)
    const sourceText = taskInput.text

    if (!sourceText.trim()) {
      setError('请输入需要处理的文本')
      return
    }

    if (!activeProfile) {
      setError('请先配置 API Key')
      return
    }

    // 勾选了额外平台时走并行对比；刷新恢复的任务始终按单平台重跑
    if (!task && comparePlatforms.length > 0) {
      await runCompare([platform, ...comparePlatforms])
      return
    }

    // 单平台运行：清掉上一次的对比结果，同一时间只展示最近一次运行
    useCompareStore.getState().reset()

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
  }, [text, platform, comparePlatforms, activeProfile, isLoading, setResult, setLoading, setError, addEntry, progress, buildRunInput, runCompare])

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
            {isLoading ? '取消处理' : compareCount > 1 ? `对比生成 ${compareCount} 个平台` : '让文案更自然'}
          </button>
        </div>

        {/* 多平台对比选件：独立整行，避免撑高 controls 网格的对齐 */}
        {compareOpen && <ComparePicker />}

        {/* 改写强度说明：独立成行，避免破坏下拉对齐 */}
        {activeRewriteMode && (
          <p className={`control-hint ${rewriteMode === 'deep' ? 'control-hint-warning' : ''}`}>
            {activeRewriteMode.description}
          </p>
        )}
      </section>

      {/* Loading（对比运行由对比面板自身的「生成中」状态展示进度） */}
      {isLoading && !compareVisible && (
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

      <ComparePanel />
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
