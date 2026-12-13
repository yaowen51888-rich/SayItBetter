import { PatternDetection, StatisticsReport } from '../../shared/types'

// ========== 阈值配置 ==========

const THRESHOLDS = {
  perplexity: { chinese: 5.0, english: 3.5 },
  burstiness: 0.30,
  lexicalDiversity: 0.85,
  sentenceStarterEntropy: 2.0,
  structuralParticleDensity: 0.04,
}

/**
 * 平台特定阈值覆盖
 * 严格平台（Twitter/微博）要求更高的 burstiness 和句首多样性
 * 宽松平台（知乎/微信）允许更均匀的句子和重复句首
 */
function getPlatformThresholds(platform?: string): typeof THRESHOLDS {
  const overrides: Record<string, Partial<typeof THRESHOLDS>> = {
    twitter: { burstiness: 0.20, sentenceStarterEntropy: 2.5 },
    weibo: { burstiness: 0.20, sentenceStarterEntropy: 2.5 },
    xiaohongshu: { burstiness: 0.25, structuralParticleDensity: 0.04 },
    linkedin: { burstiness: 0.35 },
    moments: { burstiness: 0.25 },
    zhihu: { burstiness: 0.20, sentenceStarterEntropy: 2.5 },
    wechat: { burstiness: 0.20 },
    toutiao: { burstiness: 0.35 },
  }
  const override = platform ? overrides[platform] || {} : {}
  return { ...THRESHOLDS, ...override }
}

/** 低于此长度的文本不做统计特征检测（句数太少，指标没有意义） */
export const MIN_TEXT_LENGTH = 50

// ========== 句子切分 ==========

function splitSentences(text: string): string[] {
  return text
    .split(/[。！？.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0)
}

// ========== 指标计算 ==========

/**
 * Shannon 熵: H = -Σ p(x) * log2(p(x))
 */
function shannonEntropy(frequencies: Map<string, number>, total: number): number {
  let entropy = 0
  for (const count of frequencies.values()) {
    if (count > 0) {
      const p = count / total
      entropy -= p * Math.log2(p)
    }
  }
  return entropy
}

/**
 * 短中文文本的用词熵不稳定，不作为指标。
 * 检测器据此跳过该项；文本指纹据此显示「未测」，避免把占位的 0 当成测量值
 */
export function isPerplexityMeasured(text: string): boolean {
  const chineseChars = (text.match(/[一-鿿]/g) ?? []).length
  return chineseChars === 0 || chineseChars >= 200
}

/**
 * 计算字符频率分布的 Shannon 熵作为 perplexity 近似
 */
function computePerplexity(text: string, thresholds: typeof THRESHOLDS): { value: number; isAISignal: boolean; threshold: number } {
  const chineseChars = text.match(/[一-鿿]/g) || []
  const englishWords = text.match(/[a-zA-Z]+/g) || []

  // 短中文文本 perplexity 不稳定，直接禁用
  if (!isPerplexityMeasured(text)) {
    return { value: 0, isAISignal: false, threshold: thresholds.perplexity.chinese }
  }

  let entropy = 0
  let threshold = thresholds.perplexity.chinese

  if (chineseChars.length > englishWords.length) {
    const freq = new Map<string, number>()
    for (const c of chineseChars) {
      freq.set(c, (freq.get(c) || 0) + 1)
    }
    entropy = shannonEntropy(freq, chineseChars.length)
    threshold = thresholds.perplexity.chinese
  } else if (englishWords.length > 0) {
    const freq = new Map<string, number>()
    for (const w of englishWords) {
      const lower = w.toLowerCase()
      freq.set(lower, (freq.get(lower) || 0) + 1)
    }
    entropy = shannonEntropy(freq, englishWords.length)
    threshold = thresholds.perplexity.english
  }

  return {
    value: entropy,
    isAISignal: entropy < threshold,
    threshold,
  }
}

/**
 * 计算句长突发性 (变异系数)
 */
function computeBurstiness(text: string, thresholds: typeof THRESHOLDS): StatisticsReport['burstiness'] {
  const sentences = splitSentences(text)
  if (sentences.length < 3) {
    return { cv: 0, isAISignal: false, sentenceLengths: [] }
  }

  const lengths = sentences.map(s => s.length)
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length

  if (mean === 0) {
    return { cv: 0, isAISignal: false, sentenceLengths: lengths }
  }

  const variance = lengths.reduce((sum, l) => sum + Math.pow(l - mean, 2), 0) / lengths.length
  const std = Math.sqrt(variance)
  const cv = std / mean

  return {
    cv,
    isAISignal: cv < thresholds.burstiness,
    sentenceLengths: lengths,
  }
}

/**
 * 计算词汇多样性 (Type-Token Ratio, 校正版)
 */
function computeLexicalDiversity(text: string, thresholds: typeof THRESHOLDS): StatisticsReport['lexicalDiversity'] {
  // 中文按字符，英文按单词
  const chineseChars = text.match(/[一-鿿]/g) || []
  const englishWords = text.match(/[a-zA-Z]+/g) || []

  const tokens: string[] = [
    ...chineseChars,
    ...englishWords.map(w => w.toLowerCase()),
  ]

  if (tokens.length < 10) {
    return { ttr: 0, isAISignal: false }
  }

  const uniqueTokens = new Set(tokens).size
  const rawTTR = uniqueTokens / tokens.length
  const isChineseDominant = chineseChars.length > englishWords.length

  // 中文：低 TTR 是 AI 信号（模板化重复）；英文：高 TTR 是 AI 信号（刻意避免重复）
  if (isChineseDominant) {
    const threshold = tokens.length < 100 ? 0.50 : 0.60
    return { ttr: rawTTR, isAISignal: rawTTR < threshold }
  }
  const threshold = tokens.length < 100 ? 0.95 : thresholds.lexicalDiversity
  return { ttr: rawTTR, isAISignal: rawTTR > threshold }
}

/**
 * 计算句首多样性 (信息熵)
 */
function computeSentenceStarterDiversity(text: string, thresholds: typeof THRESHOLDS): StatisticsReport['sentenceStarterDiversity'] {
  const sentences = splitSentences(text)
  if (sentences.length < 5) {
    return { entropy: 0, isAISignal: false, topStarters: [] }
  }

  const starters: string[] = []
  for (const s of sentences) {
    // 中文句首取前 2 字，英文取第一个单词
    const chineseMatch = s.match(/^[一-鿿]{2}/)
    const englishMatch = s.match(/^[a-zA-Z]+/)
    if (chineseMatch) {
      starters.push(chineseMatch[0])
    } else if (englishMatch) {
      starters.push(englishMatch[0].toLowerCase())
    }
  }

  if (starters.length < 3) {
    return { entropy: 0, isAISignal: false, topStarters: [] }
  }

  // 计算信息熵
  const freq = new Map<string, number>()
  for (const s of starters) {
    freq.set(s, (freq.get(s) || 0) + 1)
  }
  const entropy = shannonEntropy(freq, starters.length)

  // 取 top 3 高频句首词
  const topStarters = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word]) => word)

  return {
    entropy,
    isAISignal: entropy < thresholds.sentenceStarterEntropy,
    topStarters,
  }
}

/**
 * 计算结构助词密度 (中文特有)
 */
function computeStructuralParticleDensity(text: string, thresholds: typeof THRESHOLDS): StatisticsReport['structuralParticleDensity'] {
  const chineseChars = text.match(/[一-鿿]/g) || []
  if (chineseChars.length < 10) {
    return { density: 0, isAISignal: false }
  }

  const particles = text.match(/[的地得]/g) || []
  const density = particles.length / chineseChars.length

  return {
    density,
    isAISignal: density > thresholds.structuralParticleDensity,
  }
}

// ========== 公共 API ==========

/**
 * 生成完整的统计报告
 */
export function computeStatisticsReport(text: string, platform?: string): StatisticsReport {
  const thresholds = getPlatformThresholds(platform)
  return {
    perplexity: computePerplexity(text, thresholds),
    burstiness: computeBurstiness(text, thresholds),
    lexicalDiversity: computeLexicalDiversity(text, thresholds),
    sentenceStarterDiversity: computeSentenceStarterDiversity(text, thresholds),
    structuralParticleDensity: computeStructuralParticleDensity(text, thresholds),
  }
}

/**
 * 检测文本的统计特征，返回可注入到 PatternDetection[] 的检测结果
 */
export function detectStatistics(text: string, platform?: string): PatternDetection[] {
  if (text.length < MIN_TEXT_LENGTH) {
    return []
  }

  const detections: PatternDetection[] = []
  const report = computeStatisticsReport(text, platform)
  const thresholds = getPlatformThresholds(platform)

  // Perplexity 信号
  if (report.perplexity.isAISignal) {
    detections.push({
      patternId: 'stat-low-perplexity',
      category: 'style',
      severity: 'P1',
      matchedText: text.slice(0, 40) + (text.length > 40 ? '...' : ''),
      position: [0, Math.min(40, text.length)],
      suggestion: `文本用词过于可预测（熵值 ${report.perplexity.value.toFixed(2)} < ${report.perplexity.threshold}），增加用词多样性和不常见表达`,
    })
  }

  // Burstiness 信号
  if (report.burstiness.isAISignal) {
    const pos = findUniformSentenceRange(text, report.burstiness.sentenceLengths)
    detections.push({
      patternId: 'stat-low-burstiness',
      category: 'structure',
      severity: 'P1',
      matchedText: text.slice(pos[0], Math.min(pos[1], pos[0] + 50)),
      position: pos,
      suggestion: `句子长度过于均匀（变异系数 ${report.burstiness.cv.toFixed(2)} < ${thresholds.burstiness}），需要长短句交替，至少 2 处相邻句长度差 >15 字`,
    })
  }

  // Lexical Diversity 信号
  if (report.lexicalDiversity.isAISignal) {
    const isChineseDominant = (text.match(/[一-鿿]/g) || []).length > (text.match(/[a-zA-Z]+/g) || []).length
    const suggestionText = isChineseDominant
      ? `词汇多样性过低（TTR ${report.lexicalDiversity.ttr.toFixed(2)}），中文 AI 文本倾向模板化重复，增加不同词汇`
      : `词汇多样性异常高（TTR ${report.lexicalDiversity.ttr.toFixed(2)}），AI 倾向刻意用不同词汇避免重复，允许适度重复`
    detections.push({
      patternId: 'stat-ttr-anomaly',
      category: 'vocabulary',
      severity: 'P2',
      matchedText: text.slice(0, 40) + (text.length > 40 ? '...' : ''),
      position: [0, Math.min(40, text.length)],
      suggestion: suggestionText,
    })
  }

  // 句首多样性信号
  if (report.sentenceStarterDiversity.isAISignal) {
    const starters = report.sentenceStarterDiversity.topStarters.join('、')
    detections.push({
      patternId: 'stat-low-starter-diversity',
      category: 'style',
      severity: 'P1',
      matchedText: `句首高频词: ${starters}`,
      position: [0, 0],
      suggestion: `句首模式重复（熵值 ${report.sentenceStarterDiversity.entropy.toFixed(2)} < ${thresholds.sentenceStarterEntropy}），每段至少用 3 种不同句首方式`,
    })
  }

  // 结构助词密度信号
  if (report.structuralParticleDensity.isAISignal) {
    const particleMatch = text.match(/[的地得]/)
    const pos = particleMatch ? [text.indexOf(particleMatch[0]), text.indexOf(particleMatch[0]) + 1] as [number, number] : [0, 0] as [number, number]
    detections.push({
      patternId: 'stat-high-particle-density',
      category: 'vocabulary',
      severity: 'P2',
      matchedText: particleMatch ? particleMatch[0] : '的/地/得',
      position: pos,
      suggestion: `"的/地/得"密度过高（${(report.structuralParticleDensity.density * 100).toFixed(1)}% > ${(thresholds.structuralParticleDensity * 100).toFixed(1)}%），减少使用，改用名词直接修饰或动词短语`,
    })
  }

  return detections
}

/**
 * 找到句子长度最均匀的连续区域，返回 [start, end]
 */
function findUniformSentenceRange(text: string, sentenceLengths: number[]): [number, number] {
  if (sentenceLengths.length < 2) return [0, text.length]

  // 找到相邻句子长度差最小的区域
  let minDiffSum = Infinity
  let bestStart = 0

  const windowSize = Math.min(3, sentenceLengths.length)
  for (let i = 0; i <= sentenceLengths.length - windowSize; i++) {
    let diffSum = 0
    for (let j = i; j < i + windowSize - 1; j++) {
      diffSum += Math.abs(sentenceLengths[j + 1] - sentenceLengths[j])
    }
    if (diffSum < minDiffSum) {
      minDiffSum = diffSum
      bestStart = i
    }
  }

  // 定位到原文中的位置
  const sentences = splitSentences(text)
  let charPos = 0
  for (let i = 0; i < bestStart && i < sentences.length; i++) {
    charPos += sentences[i].length + 1 // +1 for separator
  }

  const endOffset = Math.min(
    bestStart + windowSize,
    sentences.length,
  )

  let endPos = charPos
  for (let i = bestStart; i < endOffset && i < sentences.length; i++) {
    endPos += sentences[i].length + 1
  }

  return [charPos, Math.min(endPos, text.length)]
}
