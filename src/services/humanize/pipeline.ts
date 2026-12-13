import { HumanizeInput, AIProvider, PatternDetection, ProgressEvent, StageName } from '../../shared/types'
import { callAIAPI, isAbortError } from './api-client'
import { buildFocusedPrompt, buildIterationPrompt, buildChunkPrompt, formatDetectedIssues } from './prompt-builder'
import { validateResult, validateLength } from './validator'
import { detectPatterns } from './pattern-detector'
import { replaceVocabulary } from './vocabulary-replacer'
import { postProcess } from './post-processor'
import { scoreCandidate } from './candidate-scorer'
import { getRewriteMode, validateFidelity } from './fidelity-validator'

// ========== 配置常量 ==========

const CHUNK_THRESHOLD = 1500
const MAX_CHUNK_SIZE = 1200

// ========== Pipeline 类型 ==========

export interface PipelineConfig {
  apiKey: string
  provider: AIProvider
  model: string
  globalDeadline: number
  maxIterations: number
  maxIssues: number
  abortSignal?: AbortSignal
  onProgress?: (event: ProgressEvent) => void
  customApiUrl?: string
}

export interface PipelineContext {
  input: HumanizeInput
  originalText: string
  currentText: string
  firstRewriteText: string | null
  detections: PatternDetection[]
  tokensUsed: number
  iterations: number
  /** Best-of-N 并行生成的候选数量（用于成本告知；单候选为 1） */
  candidatesGenerated: number
  fallbackReason?: string
  config: PipelineConfig
}

interface PipelineStage {
  name: string
  execute(ctx: PipelineContext): Promise<PipelineContext>
}

// ========== 工具函数 ==========

function normalizeParagraphs(text: string): string {
  let result = text.replace(/\n{3,}/g, '\n\n')
  result = result.replace(/([。！？.!?])\n(?![\n])/g, '$1\n\n')
  result = result
    .split('\n\n')
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .join('\n\n')
  return result
}

function splitIntoChunks(text: string): string[] {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0)
  const chunks: string[] = []
  let currentChunk = ''

  for (const para of paragraphs) {
    if (currentChunk.length + para.length > MAX_CHUNK_SIZE && currentChunk.length > 0) {
      chunks.push(currentChunk.trim())
      currentChunk = para
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + para
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim())
  }

  return chunks
}

function remainingTime(deadline: number): number {
  return Math.max(deadline - Date.now(), 5000)
}

/**
 * 容错分支共用的错误过滤：普通失败降级为 null 交给调用方兜底，用户取消原样抛出
 */
function rethrowIfCancelled(error: unknown): null {
  if (isAbortError(error)) throw error
  return null
}

// ========== Stage 实现 ==========

/**
 * 检测阶段：识别文本中的 AI 写作模式
 */
class DetectStage implements PipelineStage {
  name = 'detect'

  async execute(ctx: PipelineContext): Promise<PipelineContext> {
    ctx.detections = detectPatterns(ctx.originalText, ctx.input.platform)
    return ctx
  }
}

/**
 * 改写阶段：调用 AI API 进行文本改写，支持分块和迭代
 */
class RewriteStage implements PipelineStage {
  name = 'rewrite'

  async execute(ctx: PipelineContext): Promise<PipelineContext> {
    const { config, originalText } = ctx
    const timeout = remainingTime(config.globalDeadline)

    if (originalText.length <= CHUNK_THRESHOLD) {
      return this.rewriteSingleChunk(ctx, timeout)
    } else {
      return this.rewriteChunked(ctx, timeout)
    }
  }

  private async rewriteSingleChunk(ctx: PipelineContext, _timeout: number): Promise<PipelineContext> {
    const { config, input, detections } = ctx
    const remainingMs = remainingTime(config.globalDeadline)

    // 根据剩余时间决定候选数量
    const N = remainingMs < 30000 ? 1 : remainingMs < 60000 ? 2 : 3
    const basePrompt = buildFocusedPrompt(input, detections, config.maxIssues)
    const perCandidateTimeout = Math.floor(remainingMs / N)

    let bestText: string
    let bestTokensUsed: number

    if (N === 1) {
      const result = await callAIAPI(config.provider, config.model, config.apiKey, basePrompt, perCandidateTimeout, undefined, undefined, undefined, config.globalDeadline, config.abortSignal, config.customApiUrl)
      bestText = result.text
      bestTokensUsed = result.tokensUsed
    } else {
      // 构建多个候选变体
      const variants: Array<{ prompt: string; temp: number }> = [
        { prompt: basePrompt, temp: 0.8 },
        { prompt: basePrompt + '\n\n注意：这次改写要更大胆，允许句子结构有更大变化。', temp: 0.95 },
      ]
      if (N >= 3) {
        variants.push({ prompt: basePrompt + '\n\n注意：这次改写要保守一些，尽量保留原文措辞，只修复明确的问题。', temp: 0.7 })
      }

      const results = await Promise.all(
        variants.map(({ prompt, temp }) =>
          callAIAPI(config.provider, config.model, config.apiKey, prompt, perCandidateTimeout, undefined, undefined, temp, config.globalDeadline, config.abortSignal, config.customApiUrl)
            .catch(rethrowIfCancelled) // 单个候选失败不阻断，但用户取消必须向上传递
        )
      )

      // 评分选最优
      let bestScore = -1
      let bestIndex = -1
      for (let i = 0; i < results.length; i++) {
        if (!results[i]) continue
        const { score } = scoreCandidate(results[i]!.text, ctx.originalText, input.platform, getRewriteMode(input))
        if (score > bestScore) {
          bestScore = score
          bestIndex = i
        }
      }

      if (bestIndex === -1) {
        // 所有候选都失败，用第一个有效的
        const fallback = results.find(r => r !== null)
        if (!fallback) throw new Error('所有候选改写均失败')
        bestText = fallback!.text
        bestTokensUsed = results.reduce((sum, r) => sum + (r?.tokensUsed || 0), 0)
      } else {
        bestText = results[bestIndex]!.text
        bestTokensUsed = results.reduce((sum, r) => sum + (r?.tokensUsed || 0), 0)
      }
    }

    ctx.firstRewriteText = bestText
    ctx.currentText = bestText
    ctx.tokensUsed += bestTokensUsed
    ctx.iterations = 1
    ctx.candidatesGenerated = N

    // 迭代改写
    while (ctx.iterations < config.maxIterations) {
      // 检查取消信号
      if (config.abortSignal?.aborted) throw new DOMException('请求已取消', 'AbortError')
      // 检查全局截止时间
      if (remainingTime(config.globalDeadline) < 10000) break

      const currentDetections = detectPatterns(ctx.currentText, input.platform)
      const remainingP0 = currentDetections.filter((d) => d.severity === 'P0').length
      const remainingP1 = currentDetections.filter((d) => d.severity === 'P1').length

      if (remainingP0 === 0 && remainingP1 <= 1) break

      const iterationPrompt = buildIterationPrompt(ctx.currentText, currentDetections, ctx.iterations, input.platform, getRewriteMode(input), input.authorStyle)
      const iterationResult = await callAIAPI(config.provider, config.model, config.apiKey, iterationPrompt, remainingTime(config.globalDeadline), undefined, undefined, undefined, config.globalDeadline, config.abortSignal, config.customApiUrl)

      // 篇幅校验：如果迭代后篇幅缩短超过 15%，放弃本次迭代结果
      if (iterationResult.text.length < ctx.currentText.length * 0.85) break

      ctx.currentText = iterationResult.text
      ctx.tokensUsed += iterationResult.tokensUsed
      ctx.iterations++
    }

    return ctx
  }

  private async rewriteChunked(ctx: PipelineContext, timeout: number): Promise<PipelineContext> {
    const { config, input, detections } = ctx
    const chunks = splitIntoChunks(ctx.originalText)
    const issuesStr = formatDetectedIssues(detections)

    // 并行处理各 chunk：
    // - prevTail 传原文上一块的结尾，跨块保持人称/语气/指代连贯（并行下拿不到改写后文本，原文结尾即足够的风格锚点）
    // - 单块失败回退该块原文，不拖垮整体（与单块路径 Best-of-N 的容错策略一致）
    const chunkPromises = chunks.map((chunk, i) => {
      const prevTail = i > 0 ? chunks[i - 1].slice(-120) : ''
      const prompt = buildChunkPrompt({ ...input, text: chunk }, chunk, prevTail, issuesStr)
      return callAIAPI(config.provider, config.model, config.apiKey, prompt, timeout, undefined, undefined, undefined, config.globalDeadline, config.abortSignal, config.customApiUrl)
        .catch(rethrowIfCancelled)
    })

    const chunkResults = await Promise.all(chunkPromises)
    ctx.tokensUsed += chunkResults.reduce((sum, r) => sum + (r?.tokensUsed || 0), 0)
    ctx.currentText = chunks.map((chunk, i) => chunkResults[i]?.text ?? chunk).join('\n\n')
    ctx.firstRewriteText = ctx.currentText
    ctx.iterations = 1

    // 对合并后的结果进行迭代检测和修复
    let iterations = 0
    while (iterations < config.maxIterations - 1) {
      // 检查取消信号和全局截止时间
      if (config.abortSignal?.aborted) throw new DOMException('请求已取消', 'AbortError')
      if (remainingTime(config.globalDeadline) < 10000) break

      const currentDetections = detectPatterns(ctx.currentText, input.platform)
      const remainingP0 = currentDetections.filter((d) => d.severity === 'P0').length
      const remainingP1 = currentDetections.filter((d) => d.severity === 'P1').length

      if (remainingP0 === 0 && remainingP1 <= 1) break

      const iterationPrompt = buildIterationPrompt(ctx.currentText, currentDetections, iterations + 1, input.platform, getRewriteMode(input), input.authorStyle)
      const iterationResult = await callAIAPI(config.provider, config.model, config.apiKey, iterationPrompt, remainingTime(config.globalDeadline), undefined, undefined, undefined, config.globalDeadline, config.abortSignal, config.customApiUrl)

      if (iterationResult.text.length < ctx.currentText.length * 0.85) break

      ctx.currentText = iterationResult.text
      ctx.tokensUsed += iterationResult.tokensUsed
      iterations++
      ctx.iterations++
    }

    return ctx
  }
}

/**
 * 校验阶段：检查改写结果的篇幅和段落完整性
 */
class ValidateStage implements PipelineStage {
  name = 'validate'

  async execute(ctx: PipelineContext): Promise<PipelineContext> {
    const rewriteMode = getRewriteMode(ctx.input)
    const validation = validateResult(ctx.currentText, ctx.originalText)
    const fidelity = validateFidelity(ctx.currentText, ctx.originalText, rewriteMode)

    if (!validation.valid || !fidelity.valid) {
      // 回退策略：尝试首次改写结果
      if (ctx.firstRewriteText && ctx.firstRewriteText !== ctx.currentText) {
        const firstValidation = validateResult(ctx.firstRewriteText, ctx.originalText)
        const firstFidelity = validateFidelity(ctx.firstRewriteText, ctx.originalText, rewriteMode)
        if (firstValidation.valid && firstFidelity.valid) {
          ctx.currentText = ctx.firstRewriteText
          ctx.fallbackReason = 'validation-used-first-rewrite'
          return ctx
        }
      }

      ctx.currentText = ctx.originalText
      ctx.fallbackReason = 'validation-used-original'
    }

    return ctx
  }
}

/**
 * 后处理阶段：词汇替换 + 句式操控 + 段落规范化
 */
class PostProcessStage implements PipelineStage {
  name = 'postprocess'

  async execute(ctx: PipelineContext): Promise<PipelineContext> {
    // 1. 词汇替换
    const rewriteMode = getRewriteMode(ctx.input)
    const vocabResult = replaceVocabulary(ctx.currentText, ctx.input.platform, rewriteMode)
    ctx.currentText = vocabResult.text

    // 2. 句式操控
    const postResult = postProcess(ctx.currentText, ctx.input.platform, rewriteMode)
    ctx.currentText = postResult.text

    // 3. 段落规范化
    ctx.currentText = normalizeParagraphs(ctx.currentText)

    // 4. 最终篇幅校验
    const lengthCheck = validateLength(ctx.currentText, ctx.originalText, 0.6)
    const fidelity = validateFidelity(ctx.currentText, ctx.originalText, getRewriteMode(ctx.input))
    if ((!lengthCheck.valid || !fidelity.valid) && ctx.originalText.length > 100) {
      ctx.currentText = ctx.originalText
      ctx.fallbackReason = 'postprocess-used-original'
    }

    return ctx
  }
}

/**
 * 自检阶段：对后处理结果做最终质量检查
 * 如果仍有 P0/P1 问题且时间允许，触发一次定向修复
 */
class SelfCheckStage implements PipelineStage {
  name = 'selfcheck'

  async execute(ctx: PipelineContext): Promise<PipelineContext> {
    const { config, input } = ctx
    const remainingMs = remainingTime(config.globalDeadline)

    // 时间不足或迭代次数已用完，跳过自检
    if (remainingMs < 20000 || ctx.iterations >= config.maxIterations + 1) {
      return ctx
    }

    // 运行完整检测，只关注 P0/P1
    const detections = detectPatterns(ctx.currentText, input.platform)
    const critical = detections.filter(d => d.severity === 'P0' || d.severity === 'P1')

    if (critical.length === 0) {
      return ctx
    }

    // 评分足够高则通过
    const { score } = scoreCandidate(ctx.currentText, ctx.originalText, input.platform, getRewriteMode(input))
    if (score >= 75) {
      return ctx
    }

    // 触发一次定向修复
    const fixPrompt = buildSelfCheckFixPrompt(ctx.currentText, critical)
    try {
      const fixResult = await callAIAPI(
        config.provider, config.model, config.apiKey, fixPrompt, remainingMs - 5000,
        undefined, undefined, undefined, config.globalDeadline, config.abortSignal, config.customApiUrl
      )
      const lengthValid = fixResult.text.length >= ctx.currentText.length * 0.85
      const fidelity = validateFidelity(fixResult.text, ctx.originalText, getRewriteMode(input))
      if (lengthValid && fidelity.valid) {
        ctx.currentText = fixResult.text
        ctx.tokensUsed += fixResult.tokensUsed
        ctx.iterations++
      } else {
        ctx.fallbackReason = 'selfcheck-rejected-fidelity'
      }
    } catch (error) {
      // 自检修复失败不影响最终结果，但用户取消必须向上传递（否则任务卡在 running，刷新后会被自动重跑）
      rethrowIfCancelled(error)
    }

    return ctx
  }
}

/**
 * 构建自检定向修复 Prompt
 */
function buildSelfCheckFixPrompt(currentText: string, remainingDetections: PatternDetection[]): string {
  const issues = remainingDetections.map((d, i) => {
    const severityLabel = d.severity === 'P0' ? '【致命】' : '【明显】'
    const categoryLabel = d.category === 'structure' ? '结构' : d.category === 'vocabulary' ? '词汇' : '风格'
    return `${i + 1}. ${severityLabel}[${categoryLabel}] "${d.matchedText.slice(0, 40)}" → ${d.suggestion}`
  }).join('\n')

  return `以下是经过多轮改写后的文本，但自检仍发现以下关键问题未修复：

## 仍存在的关键问题（必须修复）
${issues}

## 当前文本

${currentText}

## 输出要求
1. 只修复上述列出的问题，其他部分不要改动
2. **严禁删减段落或句子**——只能改写措辞，不能省略内容。输出字数不得少于当前文本的 95%
3. 输出纯文本，不要解释
4. 保留所有段落，段落之间用空行分隔

修复后的文本：`
}

// ========== Pipeline 编排器 ==========

class HumanizePipeline {
  private stages: PipelineStage[]

  constructor(stages: PipelineStage[]) {
    this.stages = stages
  }

  async run(ctx: PipelineContext): Promise<PipelineContext> {
    const startTime = Date.now()
    for (const stage of this.stages) {
      ctx.config.onProgress?.({
        stage: stage.name as StageName,
        status: 'running',
        elapsed: Date.now() - startTime,
      })
      ctx = await stage.execute(ctx)
      ctx.config.onProgress?.({
        stage: stage.name as StageName,
        status: 'completed',
        elapsed: Date.now() - startTime,
      })
    }
    return ctx
  }

  get stageNames(): string[] {
    return this.stages.map(s => s.name)
  }
}

// ========== 工厂函数 ==========

/**
 * 默认管线：检测 → 改写 → 校验 → 后处理
 */
export function createDefaultPipeline(_config: PipelineConfig): HumanizePipeline {
  return new HumanizePipeline([
    new DetectStage(),
    new RewriteStage(),
    new ValidateStage(),
    new PostProcessStage(),
    new SelfCheckStage(),
  ])
}

/**
 * 轻量管线：检测 → 后处理（跳过 AI 改写，只做词汇替换）
 * 用于只有轻微 AI 痕迹（仅 P2 级别问题）的文本
 */
export function createLightPipeline(_config: PipelineConfig): HumanizePipeline {
  return new HumanizePipeline([
    new DetectStage(),
    new PostProcessStage(),
  ])
}

/**
 * 判断是否应使用轻量管线
 */
export function shouldUseLightPipeline(detections: PatternDetection[]): boolean {
  if (detections.length === 0) return true
  const hasP0 = detections.some(d => d.severity === 'P0')
  const hasP1 = detections.some(d => d.severity === 'P1')
  return !hasP0 && !hasP1
}
