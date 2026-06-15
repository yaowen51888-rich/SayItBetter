import { detectPatterns } from './pattern-detector'
import { replaceVocabulary } from './vocabulary-replacer'
import { AuditReport, PatternDetection, RewriteMode } from '../../shared/types'
import { PLATFORM_STRICTNESS } from '../../shared/constants'
import { validateFidelity } from './fidelity-validator'

export interface AuditInput {
  originalText: string
  humanizedText: string
  platform: string
  rewriteMode?: RewriteMode
  fallbackReason?: string
}

export interface DoublePassResult {
  firstPass: PatternDetection[]
  secondPass: PatternDetection[]
  vocabularyReplacements: Array<{
    original: string
    replacement: string
    tier: number
    position: number
  }>
}

/**
 * 获取平台对应的可信度权重配置
 */
function getPlatformWeights(platform: string): { p0: number; p1: number; p2: number } {
  const level = PLATFORM_STRICTNESS[platform as keyof typeof PLATFORM_STRICTNESS] || 'standard'
  const weights: Record<string, { p0: number; p1: number; p2: number }> = {
    strict: { p0: 40, p1: 15, p2: 8 },
    standard: { p0: 30, p1: 10, p2: 5 },
    loose: { p0: 20, p1: 5, p2: 2 },
  }
  return weights[level] || weights.standard
}

function countParagraphs(text: string): number {
  return text
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim().length > 0)
    .length
}

/**
 * 生成 AuditReport
 *
 * - 第一遍：检测 originalText 中的 AI 模式
 * - 第二遍：检测 humanizedText 中的 AI 模式
 * - 构建 issuesFound：基于 firstPass，若某模式在 secondPass 中不存在则标记 wasFixed=true
 * - 生成 rewriteSummary 和 confidence（基于平台严格度的动态权重）
 */
export function generateAuditReport(input: AuditInput): AuditReport {
  const firstPass = detectPatterns(input.originalText, input.platform)
  const secondPass = detectPatterns(input.humanizedText, input.platform)
  const rewriteMode = input.rewriteMode ?? 'light'
  const fidelityResult = validateFidelity(input.humanizedText, input.originalText, rewriteMode)
  const originalParagraphs = countParagraphs(input.originalText)
  const outputParagraphs = countParagraphs(input.humanizedText)

  // 用 patternId + matchedText 作为唯一键，判断 secondPass 中是否还存在
  const secondPassKeys = new Set(
    secondPass.map((d) => `${d.patternId}:${d.matchedText}`),
  )

  const issuesFound = firstPass.map((detection) => {
    const key = `${detection.patternId}:${detection.matchedText}`
    const wasFixed = !secondPassKeys.has(key)
    return {
      category: detection.category,
      severity: detection.severity,
      original: detection.matchedText,
      suggestion: detection.suggestion,
      wasFixed,
    }
  })

  const fixedCount = issuesFound.filter((i) => i.wasFixed).length
  const remainingCount = issuesFound.length - fixedCount

  const rewriteSummary =
    `检测到 ${firstPass.length} 个 AI 写作模式，已修复 ${fixedCount} 个，剩余 ${remainingCount} 个。`

  // 基于平台严格度的动态可信度计算
  const weights = getPlatformWeights(input.platform)
  const remainingP0 = issuesFound.filter((i) => !i.wasFixed && i.severity === 'P0').length
  const remainingP1 = issuesFound.filter((i) => !i.wasFixed && i.severity === 'P1').length
  const remainingP2 = issuesFound.filter((i) => !i.wasFixed && i.severity === 'P2').length

  const penalty = remainingP0 * weights.p0 + remainingP1 * weights.p1 + remainingP2 * weights.p2
  const confidence = Math.max(0, Math.min(100, 100 - penalty))

  return {
    issuesFound,
    rewriteSummary,
    fidelity: {
      rewriteMode,
      paragraphs: {
        original: originalParagraphs,
        output: outputParagraphs,
        changed: originalParagraphs !== outputParagraphs,
      },
      lengthRatio: fidelityResult.lengthRatio,
      missingFacts: fidelityResult.missingFacts,
      wasFallback: Boolean(input.fallbackReason),
      fallbackReason: input.fallbackReason,
    },
    secondPassResult: {
      remainingIssues: remainingCount,
      confidence,
    },
  }
}

/**
 * 执行双遍检测
 *
 * - 第一遍：detectPatterns(text) + replaceVocabulary(text)
 * - 第二遍：detectPatterns(词汇替换后的文本)
 *
 * @param text 待检测文本
 * @param platform 目标平台（预留，暂未使用）
 */
export function runDoublePass(text: string, platform: string, rewriteMode: RewriteMode = 'light'): DoublePassResult {
  const firstPass = detectPatterns(text, platform)
  const vocabResult = replaceVocabulary(text, platform, rewriteMode)
  const secondPass = detectPatterns(vocabResult.text, platform)

  return {
    firstPass,
    secondPass,
    vocabularyReplacements: vocabResult.replacements,
  }
}
