import {
  HumanizeInput,
  HumanizeResultV2,
  AIProvider,
  ProgressEvent,
  TaskRecord,
} from '../shared/types'
import { getCache, setCache, DEFAULT_TTL_DAYS } from './cache'
import { generateAuditReport } from './humanize/audit-report'
import { detectPatterns } from './humanize/pattern-detector'
import { DEFAULT_MODELS } from './humanize/api-client'
import {
  createDefaultPipeline,
  createLightPipeline,
  shouldUseLightPipeline,
  PipelineConfig,
  PipelineContext,
} from './humanize/pipeline'
import { stripMarkdown } from './humanize/markdown-stripper'
import { getActiveTask, getLatestCompletedTask, cleanupStaleTasks } from './tasks'

const GLOBAL_TIMEOUT = 180000

// 全局 Promise 引用：组件卸载不中断
let activePromise: Promise<HumanizeResultV2> | null = null
let activeTaskId: string | null = null

export function getActiveRun(): { promise: Promise<HumanizeResultV2>; taskId: string } | null {
  if (activePromise && activeTaskId) return { promise: activePromise, taskId: activeTaskId }
  return null
}

export function cancelActiveRun(): void {
  activePromise = null
  activeTaskId = null
}

function registerActiveRun(taskId: string | undefined, promise: Promise<HumanizeResultV2>): void {
  if (!taskId) return

  activeTaskId = taskId
  activePromise = promise

  const clearActiveRun = () => {
    if (activePromise === promise && activeTaskId === taskId) {
      activePromise = null
      activeTaskId = null
    }
  }

  promise.then(clearActiveRun, clearActiveRun)
}

/**
 * 人性化处理内容（支持迭代改写 + 长文本分块）
 */
export function humanizeContent(
  input: HumanizeInput,
  apiKey: string,
  provider: AIProvider,
  model?: string,
  abortSignal?: AbortSignal,
  onProgress?: (event: ProgressEvent) => void,
  taskId?: string,
  customApiUrl?: string
): Promise<HumanizeResultV2> {
  const promise = runHumanizeContent(input, apiKey, provider, model, abortSignal, onProgress, customApiUrl)
  registerActiveRun(taskId, promise)
  return promise
}

async function runHumanizeContent(
  input: HumanizeInput,
  apiKey: string,
  provider: AIProvider,
  model?: string,
  abortSignal?: AbortSignal,
  onProgress?: (event: ProgressEvent) => void,
  customApiUrl?: string
): Promise<HumanizeResultV2> {
  const startTime = Date.now()
  const resolvedModel = model || DEFAULT_MODELS[provider] || 'gpt-5.4-mini'
  const globalDeadline = startTime + GLOBAL_TIMEOUT

  // 预处理：剥离 markdown 格式语法，避免干扰检测和改写
  const cleanText = stripMarkdown(input.text)

  try {
    // 1. 检查缓存（用原始输入 + 提供商维度作为缓存键）
    const cached = await getCache(input, provider, customApiUrl)
    if (cached) {
      return {
        ...cached.output,
        cached: true,
        processingTime: Date.now() - startTime,
      }
    }

    // 2. 首轮检测，决定管线类型（用纯文本）
    const initialDetections = detectPatterns(cleanText, input.platform)
    const useLight = shouldUseLightPipeline(initialDetections)

    // 4. 构建管线配置
    const config: PipelineConfig = {
      apiKey,
      provider,
      model: resolvedModel,
      globalDeadline,
      maxIterations: 2,
      maxIssues: 8,
      abortSignal,
      onProgress,
      customApiUrl,
    }

    // 5. 选择并执行管线
    const pipeline = useLight ? createLightPipeline(config) : createDefaultPipeline(config)

    const ctx: PipelineContext = {
      input,
      originalText: cleanText,
      currentText: cleanText,
      firstRewriteText: null,
      detections: initialDetections,
      tokensUsed: 0,
      iterations: 0,
      candidatesGenerated: 0,
      config,
    }

    const ctxResult = await pipeline.run(ctx)

    // 7. 生成最终 audit report（纯文本对比）
    const auditReport = generateAuditReport({
      originalText: cleanText,
      humanizedText: ctxResult.currentText,
      platform: input.platform,
      rewriteMode: input.rewriteMode,
      fallbackReason: ctxResult.fallbackReason,
    })

    const output: HumanizeResultV2 = {
      content: ctxResult.currentText,
      auditReport,
      tokensUsed: ctxResult.tokensUsed,
      model: resolvedModel,
      platform: input.platform,
      processingTime: Date.now() - startTime,
      // Best-of-N 成本告知：仅多候选时暴露，UI 据此提示 tokens 含全部候选消耗
      candidatesGenerated: ctxResult.candidatesGenerated > 1 ? ctxResult.candidatesGenerated : undefined,
    }

    // 8. 保存到缓存
    await setCache(input, output, DEFAULT_TTL_DAYS, provider, customApiUrl)

    return output
  } catch (error) {
    console.error('Humanize content error:', error)
    throw error
  }
}

/**
 * 启动时恢复：检查 IndexedDB 中有无未完成任务
 */
export async function recoverFromRefresh(): Promise<{
  type: 'running' | 'completed' | 'none'
  task?: TaskRecord
  result?: HumanizeResultV2
}> {
  await cleanupStaleTasks()

  // 1. 检查是否有 running 任务
  const activeTask = await getActiveTask()
  if (activeTask) {
    return { type: 'running', task: activeTask }
  }

  // 2. 检查最近完成的任务（刷新后结果丢失场景）
  const completedTask = await getLatestCompletedTask()
  if (completedTask?.result) {
    return { type: 'completed', task: completedTask, result: completedTask.result }
  }

  return { type: 'none' }
}
