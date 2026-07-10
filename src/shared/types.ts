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
    remainingIssues: number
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
  cached?: boolean
  processingTime?: number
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

// ========== 反馈数据收集（opt-in，本地） ==========

export type FeedbackOutcome = 'positive' | 'negative'

// ponytail: 只存统计特征向量，不存原文；主动捐原文走 Flow B（单独 opt-in）
export interface FeedbackStatVector {
  perplexity: number
  burstiness: number                  // 句长变异系数 cv
  lexicalDiversity: number            // 词汇多样性 ttr
  sentenceStarterEntropy: number      // 句首熵
  structuralParticleDensity: number   // 结构助词密度
}

export interface FeedbackRecord {
  id: string                          // 主键：ts+随机
  ts: number
  outcome: FeedbackOutcome
  platform: PlatformKey
  rewriteMode: RewriteMode
  model: string
  confidence: number | null           // auditReport.secondPassResult.confidence
  tokensUsed: number
  stats: {
    original: FeedbackStatVector
    rewritten: FeedbackStatVector
  }
  detections: { p0: number; p1: number; p2: number }  // 改写后剩余检测计数
}
