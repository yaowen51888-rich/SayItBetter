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
function getPlatformWeights(platform: string): { p0: number; p1: number; p2: number; floor: number; cap: number } {
  const level = PLATFORM_STRICTNESS[platform as keyof typeof PLATFORM_STRICTNESS] || 'standard'
  const weights: Record<string, { p0: number; p1: number; p2: number; floor: number; cap: number }> = {
    strict:   { p0: 30, p1: 12, p2: 6,  floor: 20, cap: 80 },
    standard: { p0: 25, p1: 10, p2: 5,  floor: 30, cap: 85 },
    loose:    { p0: 20, p1: 6,  p2: 3,  floor: 45, cap: 90 },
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

  // 用 patternId 判断修复状态：只要 secondPass 中仍存在同类型模式，即视为未修复
  const secondPassPatternIds = new Set(secondPass.map((d) => d.patternId))
  const firstPassPatternIds = new Set(firstPass.map((d) => d.patternId))

  const issuesFound = firstPass.map((detection) => ({
    patternId: detection.patternId,
    category: detection.category,
    severity: detection.severity,
    original: detection.matchedText,
    suggestion: detection.suggestion,
    wasFixed: !secondPassPatternIds.has(detection.patternId),
  }))

  const newIssues = secondPass
    .filter((d) => !firstPassPatternIds.has(d.patternId))
    .map((d) => ({
      patternId: d.patternId,
      category: d.category,
      severity: d.severity,
      matchedText: d.matchedText,
      suggestion: d.suggestion,
    }))

  const fixedCount = issuesFound.filter((i) => i.wasFixed).length
  const remainingCount = issuesFound.length - fixedCount

  const rewriteSummary =
    `检测到 ${firstPass.length} 个 AI 写作模式，已修复 ${fixedCount} 个，剩余 ${remainingCount} 个，改写后新增 ${newIssues.length} 个问题。`

  // 基于平台严格度的动态可信度计算：按 patternId 去重，避免同一模式重复惩罚
  const weights = getPlatformWeights(input.platform)
  const allRemainingIds = new Set([
    ...issuesFound.filter((i) => !i.wasFixed).map((i) => i.patternId),
    ...newIssues.map((i) => i.patternId),
  ])
  const remainingP0 = [...allRemainingIds].filter((id) =>
    issuesFound.find((i) => i.patternId === id && !i.wasFixed)?.severity === 'P0' ||
    newIssues.find((i) => i.patternId === id)?.severity === 'P0'
  ).length
  const remainingP1 = [...allRemainingIds].filter((id) =>
    issuesFound.find((i) => i.patternId === id && !i.wasFixed)?.severity === 'P1' ||
    newIssues.find((i) => i.patternId === id)?.severity === 'P1'
  ).length
  const remainingP2 = [...allRemainingIds].filter((id) =>
    issuesFound.find((i) => i.patternId === id && !i.wasFixed)?.severity === 'P2' ||
    newIssues.find((i) => i.patternId === id)?.severity === 'P2'
  ).length

  const rawPenalty = remainingP0 * weights.p0 + remainingP1 * weights.p1 + remainingP2 * weights.p2
  const cappedPenalty = Math.min(rawPenalty, weights.cap)
  const confidence = Math.max(weights.floor, Math.min(100, 100 - cappedPenalty))

  // remainingIssues 与 confidence 同口径：按 patternId 去重后的剩余问题数（含改写后新增）
  const remainingIssues = allRemainingIds.size

  const voiceQuality = computeVoiceQuality(input.originalText, input.humanizedText, secondPass)

  return {
    issuesFound,
    newIssues,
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
      remainingIssues,
      confidence,
    },
    voiceQuality,
  }
}

function computeVoiceQuality(
  originalText: string,
  humanizedText: string,
  secondPass: PatternDetection[],
): AuditReport['voiceQuality'] {
  const sentences = humanizedText.split(/[。！？.!?]+/).filter((s) => s.trim().length > 0)
  const lengths = sentences.map((s) => s.length)
  const mean = lengths.reduce((a, b) => a + b, 0) / (lengths.length || 1)
  const variance = lengths.reduce((sum, l) => sum + Math.pow(l - mean, 2), 0) / (lengths.length || 1)
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0
  const rhythm = Math.min(100, Math.round(cv * 200))

  const connectorCount = secondPass.filter((d) => d.patternId === 'ai-connector-words').length
  const hedgingCount = secondPass.filter(
    (d) => d.patternId === 'ai-hedging' || d.patternId === 'hedging',
  ).length
  const directness = Math.max(0, 100 - connectorCount * 10 - hedgingCount * 15)

  const genericOpenings = secondPass.filter(
    (d) => d.patternId === 'template-opening' || d.patternId === 'formal-openers' || d.patternId === 'universal-truth',
  ).length
  const genericClosings = secondPass.filter(
    (d) => d.patternId === 'in-conclusion' || d.patternId === 'call-to-action-end',
  ).length
  const authenticity = Math.max(0, 100 - genericOpenings * 20 - genericClosings * 20)

  const lengthRatio = humanizedText.length / (originalText.length || 1)
  const conciseness = lengthRatio > 1.5
    ? Math.max(0, 100 - (lengthRatio - 1.5) * 40)
    : Math.min(100, lengthRatio * 100)

  return {
    rhythm: Math.round(rhythm),
    directness: Math.round(directness),
    authenticity: Math.round(authenticity),
    conciseness: Math.round(conciseness),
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
