export interface ValidationResult {
  valid: boolean
  lengthRatio: number
  paragraphRatio: number
  message?: string
}

/**
 * 篇幅比例校验
 */
export function validateLength(
  output: string,
  reference: string,
  minRatio: number = 0.7
): { valid: boolean; ratio: number } {
  if (reference.length === 0) return { valid: true, ratio: 1 }
  const ratio = output.length / reference.length
  return { valid: ratio >= minRatio, ratio }
}

/**
 * 段落数量校验
 */
export function validateParagraphCount(
  output: string,
  reference: string,
  minRatio: number = 0.7
): { valid: boolean; ratio: number } {
  const refParagraphs = reference.split(/\n\s*\n/).filter(p => p.trim().length > 0).length
  const outParagraphs = output.split(/\n\s*\n/).filter(p => p.trim().length > 0).length
  if (refParagraphs === 0) return { valid: true, ratio: 1 }
  const ratio = outParagraphs / refParagraphs
  return { valid: ratio >= minRatio, ratio }
}

/**
 * 关键句子保持度检查
 * 从原文中提取长度 > 10 字的唯一句子片段，检查输出中是否存在模糊匹配
 */
function checkKeySentenceRetention(output: string, originalText: string): {
  retained: number
  total: number
  missing: string[]
} {
  // 提取原文中的句子（以句号、问号、感叹号结尾）
  const sentences = originalText
    .split(/[。！？.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 10)

  // 去重
  const uniqueSentences = [...new Set(sentences)]
  if (uniqueSentences.length === 0) return { retained: 0, total: 0, missing: [] }

  let retained = 0
  const missing: string[] = []

  for (const sentence of uniqueSentences) {
    // 模糊匹配：取句子的核心片段（前 8 个字符）
    const core = sentence.slice(0, 8)
    if (output.includes(core)) {
      retained++
    } else {
      missing.push(sentence.slice(0, 30))
    }
  }

  return { retained, total: uniqueSentences.length, missing }
}

/**
 * 综合结果校验
 */
export function validateResult(output: string, originalText: string): ValidationResult {
  if (originalText.length <= 100) {
    // 短文本不做严格校验
    return { valid: true, lengthRatio: 1, paragraphRatio: 1 }
  }

  const lengthCheck = validateLength(output, originalText)
  const paragraphCheck = validateParagraphCount(output, originalText)
  const sentenceCheck = checkKeySentenceRetention(output, originalText)

  const issues: string[] = []

  if (!lengthCheck.valid) {
    issues.push(`篇幅过短: ${(lengthCheck.ratio * 100).toFixed(0)}% < 70%`)
  }

  if (!paragraphCheck.valid) {
    issues.push(`段落数不足: ${(paragraphCheck.ratio * 100).toFixed(0)}% < 70%`)
  }

  // 关键句子保持度低于 50% 也算不合格
  if (sentenceCheck.total > 3 && sentenceCheck.retained / sentenceCheck.total < 0.5) {
    issues.push(`关键句子丢失过多: ${sentenceCheck.retained}/${sentenceCheck.total}`)
  }

  return {
    valid: issues.length === 0,
    lengthRatio: lengthCheck.ratio,
    paragraphRatio: paragraphCheck.ratio,
    message: issues.length > 0 ? issues.join('; ') : undefined,
  }
}
