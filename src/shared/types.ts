import { PlatformKey } from './constants'

// AI 提供商类型
export type AIProvider =
  | 'openai'        // OpenAI (GPT-4)
  | 'claude'        // Anthropic (Claude)
  | 'qwen'          // 阿里通义千问
  | 'glm'           // 智谱 GLM
  | 'wenxin'        // 百度文心一言
  | 'kimi'          // 月之暗面 Kimi
  | 'deepseek'      // DeepSeek
  | 'doubao'        // 火山云豆包
  | 'custom'        // 自定义 API

// ========== API配置档案 ==========

/**
 * API配置档案
 */
export interface ApiProfile {
  id: string                    // 唯一ID
  provider: AIProvider          // 提供商类型
  apiKey: string               // API密钥
  model: string                // 默认生成模型
  customApiUrl?: string        // 自定义端点
  createdAt: number            // 创建时间
  isDefault?: boolean          // 是否为默认配置
}

// ========== 网站化重构新增类型 ==========

export interface AuditReport {
  issuesFound: Array<{
    patternId: string
    category: 'vocabulary' | 'structure' | 'style'
    severity: 'P0' | 'P1' | 'P2'
    original: string
    suggestion: string
    wasFixed: boolean
  }>
  newIssues: Array<{
    patternId: string
    category: 'vocabulary' | 'structure' | 'style'
    severity: 'P0' | 'P1' | 'P2'
    matchedText: string
    suggestion: string
  }>
  rewriteSummary: string
  fidelity: {
    rewriteMode: RewriteMode
    paragraphs: {
      original: number
      output: number
      changed: boolean
    }
    lengthRatio: number
    missingFacts: string[]
    wasFallback: boolean
    fallbackReason?: string
  }
  secondPassResult: {
    /** 最终文本中仍被检测到的问题数，按模式类型去重（= 原问题未修复 + 改写新引入） */
    remainingIssues: number
    /** 改写后新引入的问题数，按模式类型去重：第二遍出现、第一遍没有的模式类型 */
    introducedIssues: number
    confidence: number
  }
  voiceQuality: {
    rhythm: number
    directness: number
    authenticity: number
    conciseness: number
  }
}

export interface HumanizeResultV2 {
  content: string
  auditReport: AuditReport
  tokensUsed: number
  model: string
  /** 本次改写使用的目标平台。随结果保存，字数合规、文本指纹等平台相关展示不依赖当前选择器 */
  platform?: PlatformKey
  cached?: boolean
  processingTime?: number
  /** Best-of-N 并行生成的候选数量（>1 时 tokens 已计入全部候选消耗） */
  candidatesGenerated?: number
}

export interface ToneConfig {
  id: string
  name: string
  prompt: string
}

export interface PatternDetection {
  patternId: string
  category: 'structure' | 'vocabulary' | 'style'
  severity: 'P0' | 'P1' | 'P2'
  matchedText: string
  position: [number, number]
  suggestion: string
}

export type RewriteMode = 'light' | 'platform' | 'deep'

export interface VocabularyReplacement {
  word: string
  tier: 1 | 2 | 3
  replacement: string
  context?: string
}

export interface HumanizeInput {
  text: string
  platform: PlatformKey
  tone?: string
  model?: string
  enableDoublePass?: boolean
  rewriteMode?: RewriteMode
  /**
   * 作者文风约束行（由设置页的样本在本地提取，见 author-style.ts）。
   * 随输入一起保存：历史可回放，缓存键也随之隔离——开关文风不会命中旧缓存
   */
  authorStyle?: string
}

export interface HistoryEntry {
  id: string
  timestamp: number
  input: HumanizeInput
  output: HumanizeResultV2
}

export interface CacheEntryV2 {
  key: string
  inputHash: string
  input: HumanizeInput
  output: HumanizeResultV2
  createdAt: number
  expiresAt: number
  hitCount: number
}

// ========== 多平台对比 ==========

/** 单路对比的结果状态：done 之外的都视为该路没有可用结果 */
export type CompareOutcome =
  | { status: 'done'; result: HumanizeResultV2 }
  | { status: 'failed'; error: string }
  | { status: 'cancelled' }

export interface CompareLeg {
  platform: PlatformKey
  status: 'running' | CompareOutcome['status']
  result?: HumanizeResultV2
  error?: string
}

// ========== 统计特征检测类型 ==========

export interface StatisticsReport {
  perplexity: {
    value: number
    isAISignal: boolean
    threshold: number
  }
  burstiness: {
    cv: number
    isAISignal: boolean
    sentenceLengths: number[]
  }
  lexicalDiversity: {
    ttr: number
    isAISignal: boolean
  }
  sentenceStarterDiversity: {
    entropy: number
    isAISignal: boolean
    topStarters: string[]
  }
  structuralParticleDensity: {
    density: number
    isAISignal: boolean
  }
}

// ========== 后处理类型 ==========

export interface PostProcessResult {
  text: string
  operations: Array<{
    type: 'merge-sentences' | 'split-sentence' | 'reorder-clause'
    position: number
    description: string
  }>
}

// ========== Pipeline 进度与任务持久化类型 ==========

export type StageName = 'detect' | 'rewrite' | 'validate' | 'postprocess' | 'selfcheck'

export interface ProgressEvent {
  stage: StageName
  status: 'running' | 'completed'
  message?: string
  elapsed: number
}

export type TaskStatus = 'running' | 'completed' | 'failed' | 'cancelled'

export interface TaskRecord {
  taskId: string
  input: HumanizeInput
  status: TaskStatus
  currentStage: StageName
  stagesCompleted: StageName[]
  result: HumanizeResultV2 | null
  error: string | null
  startedAt: number
  completedAt: number | null
}
