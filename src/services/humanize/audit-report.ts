import { detectPatterns } from './pattern-detector'
import { AuditReport, RewriteMode } from '../../shared/types'
import { PLATFORM_STRICTNESS } from '../../shared/constants'
import { validateFidelity } from './fidelity-validator'

export interface AuditInput {
  originalText: string
  humanizedText: string
  platform: string
  rewriteMode?: RewriteMode
  fallbackReason?: string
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

  // 新引入：第二遍中不属于第一遍的检测项（原问题被换了个写法，或改写制造的新痕迹）
  const firstPassKeys = new Set(
    firstPass.map((d) => `${d.patternId}:${d.matchedText}`),
  )
  const introducedIssues = secondPass.filter(
    (d) => !firstPassKeys.has(`${d.patternId}:${d.matchedText}`),
  ).length

  // 置信度与剩余问题均按最终文本的实际检测结果计算（含新引入），而非仅追踪原始问题
  const weights = getPlatformWeights(input.platform)
  const remainingP0 = secondPass.filter((d) => d.severity === 'P0').length
  const remainingP1 = secondPass.filter((d) => d.severity === 'P1').length
  const remainingP2 = secondPass.filter((d) => d.severity === 'P2').length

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
      remainingIssues: secondPass.length,
      introducedIssues,
      confidence,
    },
  }
}
