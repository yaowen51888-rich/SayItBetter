import { PatternDetection } from '../../shared/types'
import { AI_PATTERNS } from '../../shared/constants'
import { detectStatistics } from './statistics-detector'

interface DetectionRule {
  id: string
  category: 'structure' | 'vocabulary' | 'style'
  severity: 'P0' | 'P1' | 'P2'
  regex: RegExp
  suggestion: string
}

const DETECTION_RULES: DetectionRule[] = [
  // ========== Structure (P0) ==========
  {
    id: 'chatbot-disclaimer',
    category: 'structure',
    severity: 'P0',
    regex: /as an ai (language model|assistant)/i,
    suggestion: '删除AI身份声明，直接回答问题',
  },
  {
    id: 'vague-attribution',
    category: 'structure',
    severity: 'P0',
    regex: /(experts believe|studies show|researchers found|many people think|it is widely known)/i,
    // 不要求"使用具体来源"——模型不知道来源时会编造引用，堵住幻觉注入
    suggestion: '删除模糊归因，或改为主观表述（如"我认为"）；不要虚构具体来源',
  },
  {
    id: 'exaggerated-significance',
    category: 'structure',
    severity: 'P0',
    regex: /(watershed moment|game-changer|landmark|groundbreaking|revolutionary|paradigm shift)/i,
    suggestion: '用平实的语言描述重要性',
  },

  // ========== Structure (P1) ==========
  {
    id: 'template-opening',
    category: 'structure',
    severity: 'P1',
    regex: /^(certainly|absolutely|definitely|let's dive (in|into)|let's explore)/i,
    suggestion: '避免程式化开头，直接切入主题',
  },
  {
    id: 'lets-opening',
    category: 'structure',
    severity: 'P1',
    regex: /\blet's\b/gi,
    suggestion: '减少使用"让我们"，改用更直接的表达',
  },
  {
    id: 'tier1-vocabulary',
    category: 'structure',
    severity: 'P1',
    regex: /\b(leverage|commence|utilize|endeavor|facilitate|implement|optimize|streamline|enhance|foster)\b/gi,
    suggestion: '替换为更口语化的词汇（如 use, start, try, help, carry out, improve, support）',
  },

  // ========== Structure (P2) ==========
  {
    id: 'generic-conclusion',
    category: 'structure',
    severity: 'P2',
    regex: /(in conclusion|to summarize|in summary|overall|all in all)/i,
    suggestion: '避免使用程式化总结语',
  },
  {
    id: 'rule-of-three',
    category: 'structure',
    severity: 'P2',
    regex: /(first,?( second,?( third|finally)?)?|firstly,? secondly,? (thirdly|finally)?)/i,
    suggestion: '避免机械的三段式结构',
  },
  {
    id: 'transitional-stacking',
    category: 'structure',
    severity: 'P2',
    regex: /\b(moreover|furthermore|additionally|in addition|consequently|therefore|thus|hence)\b/gi,
    suggestion: '减少过渡词堆砌，让段落自然衔接',
  },

  // ========== Vocabulary (P0) ==========
  {
    id: 'promotional-language',
    category: 'vocabulary',
    severity: 'P0',
    regex: /(vibrant|thriving|bustling|exciting|dynamic|innovative ecosystem)/i,
    suggestion: '删除宣传性语言，用客观描述替代',
  },

  // ========== Vocabulary (P1) ==========
  {
    id: 'chatbot-phrases',
    category: 'vocabulary',
    severity: 'P1',
    regex: /(i'm here to help|feel free to ask|don't hesitate)/i,
    suggestion: '删除AI客服式表达',
  },

  // ========== Style (P1) ==========
  {
    id: 'ing-analysis',
    category: 'style',
    severity: 'P1',
    regex: /\b(is|are|was|were) \w+ing\b/g,
    suggestion: '避免使用"is/are doing"的肤浅分析句式',
  },
  {
    id: 'hedging',
    category: 'style',
    severity: 'P1',
    regex: /\b(might|could|potentially|perhaps|possibly|may|seems to|appears to)\b/gi,
    suggestion: '减少模糊限定词，增强表达确定性',
  },

  // ========== Style (P2) ==========
  {
    id: 'copula-avoidance',
    category: 'style',
    severity: 'P2',
    regex: /\b(is poised to|is set to|is slated to|is expected to)\b/gi,
    suggestion: '使用更直接的动词替代',
  },
  {
    id: 'negative-parallelism',
    category: 'style',
    severity: 'P2',
    regex: /\b(not only.*but also|neither.*nor|both.*and)\b/gi,
    suggestion: '避免程式化的排比结构',
  },
  {
    id: 'list-structure',
    category: 'style',
    severity: 'P2',
    regex: /^(\s*[-*•]\s+.+\n?){3,}/gm,
    suggestion: '避免过度使用列表，改用连贯段落',
  },

  // ========== Vocabulary/Style (P1) - 中优先级补全 ==========
  {
    id: 'explicit-metaphor-en',
    category: 'vocabulary',
    severity: 'P1',
    regex: /\b(delve|tapestry)\b/gi,
    suggestion: '替换为 explore/examine (delve) 或 mix/combination (tapestry)',
  },
  {
    id: 'verbal-tics-en',
    category: 'style',
    severity: 'P1',
    regex: /\b(so to speak|if you will|at the end of the day|when all is said and done)\b/gi,
    suggestion: '删除填充语',
  },
  {
    id: 'verbosity-en',
    category: 'vocabulary',
    severity: 'P1',
    regex: /\b(the fact that|in order to|due to the fact that)\b/gi,
    suggestion: '用更简洁的表达（because/to）',
  },
]

// Tier 2 词汇表
const TIER2_WORDS = [
  'comprehensive', 'robust', 'holistic', 'seamless', 'scalable',
  'actionable', 'impactful', 'sustainable', 'strategic', 'insightful',
  'cutting-edge', 'state-of-the-art', 'best-in-class', 'world-class',
  'mission-critical', 'value-added', 'forward-thinking',
]

// Tier 3 词汇表（更隐蔽的AI词汇）
const TIER3_WORDS = [
  'delve', 'embark', 'navigate', 'unveil', 'unravel', 'illuminate',
  'shed light on', 'paint a picture', 'tapestry', 'mosaic', 'landscape',
  'realm', 'sphere', 'arena', 'domain', 'fabric', 'nexus', 'interplay',
  'synergy', 'confluence', 'juxtaposition', 'dichotomy', 'paradox',
  'undercurrent', 'overarching', 'multifaceted', 'multidimensional',
  'nuanced', 'layered', 'intricate', 'complex', 'sophisticated',
]

/**
 * 检测文本中的AI写作模式
 */
export function detectPatterns(text: string, platform?: string): PatternDetection[] {
  // 超大文本防护，避免正则回溯耗时
  if (text.length > 100000) {
    return []
  }

  const detections: PatternDetection[] = []

  // 基于规则的正则检测
  for (const rule of DETECTION_RULES) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : rule.regex.flags + 'g'
    const regex = new RegExp(rule.regex.source, flags)
    let match: RegExpExecArray | null

    while ((match = regex.exec(text)) !== null) {
      detections.push({
        patternId: rule.id,
        category: rule.category,
        severity: rule.severity,
        matchedText: match[0],
        position: [match.index, match.index + match[0].length],
        suggestion: rule.suggestion,
      })

      // 避免无限循环：如果匹配为空字符串，前进一位
      if (match[0].length === 0) {
        regex.lastIndex = match.index + 1
      }
    }
  }

  // Tier 2 词汇聚类检测
  detections.push(...detectTierCluster(text, TIER2_WORDS, 2, 'tier2-cluster'))

  // Tier 3 词汇聚类检测
  detections.push(...detectTierCluster(text, TIER3_WORDS, 3, 'tier3-cluster'))

  // 破折号过度使用检测
  detections.push(...detectDashOveruse(text))

  // 同义词循环检测
  detections.push(...detectSynonymCycling(text))

  // 统一段落长度检测
  detections.push(...detectUniformParagraphs(text))

  // 粗体过度使用检测
  detections.push(...detectBoldOveruse(text))

  // Emoji过度使用检测
  detections.push(...detectEmojiOveruse(text))

  // 中文 AI 模式检测 (constants.ts 中的 36 条规则)
  detections.push(...detectChinesePatterns(text))

  // 统计特征检测 (Perplexity/Burstiness/TTR/句首多样性/结构助词密度)
  detections.push(...detectStatistics(text, platform))

  return detections
}

/**
 * 检测Tier词汇聚类
 */
function detectTierCluster(
  text: string,
  wordList: string[],
  tier: number,
  patternId: string,
): PatternDetection[] {
  const detections: PatternDetection[] = []
  const foundWords: { word: string; index: number }[] = []

  for (const word of wordList) {
    // Escape special regex characters except whitespace
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, (m) => '\\' + m).replace(/\s+/g, '\\s+')
    const regex = new RegExp(`\\b${escapedWord}\\b`, 'gi')
    let match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      foundWords.push({ word: match[0], index: match.index })
      if (match[0].length === 0) {
        regex.lastIndex = match.index + 1
      }
    }
  }

  // 按位置排序
  foundWords.sort((a, b) => a.index - b.index)

  // 检测聚类：在100个字符范围内出现3个及以上
  for (let i = 0; i < foundWords.length; i++) {
    const cluster = [foundWords[i]]
    for (let j = i + 1; j < foundWords.length; j++) {
      if (foundWords[j].index - foundWords[i].index <= 100) {
        cluster.push(foundWords[j])
      } else {
        break
      }
    }

    if (cluster.length >= 3) {
      const start = cluster[0].index
      const end = cluster[cluster.length - 1].index + cluster[cluster.length - 1].word.length
      detections.push({
        patternId,
        category: 'vocabulary',
        severity: 'P1',
        matchedText: text.slice(start, end),
        position: [start, end],
        suggestion: tier === 2
          ? '避免在同一段落中密集使用Tier 2词汇'
          : '避免在同一段落中密集使用Tier 3词汇',
      })
      // 跳过已聚类的词
      i += cluster.length - 1
    }
  }

  return detections
}

/**
 * 检测破折号过度使用
 */
function detectDashOveruse(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []
  const emDashRegex = /[—–-]{2,}/g
  let match: RegExpExecArray | null

  while ((match = emDashRegex.exec(text)) !== null) {
    detections.push({
      patternId: 'dash-overuse',
      category: 'style',
      severity: 'P1',
      matchedText: match[0],
      position: [match.index, match.index + match[0].length],
      suggestion: '减少连续破折号的使用',
    })
  }

  // 统计全文破折号数量
  const allDashes = text.match(/[—–-]/g)
  if (allDashes && allDashes.length > 5) {
    // 如果全文超过5个破折号，添加一个整体检测
    const firstDash = text.search(/[—–-]/)
    if (firstDash >= 0) {
      detections.push({
        patternId: 'dash-overuse',
        category: 'style',
        severity: 'P1',
        matchedText: allDashes[0],
        position: [firstDash, firstDash + 1],
        suggestion: `全文使用了${allDashes.length}个破折号，建议减少使用`,
      })
    }
  }

  return detections
}

/**
 * 检测同义词循环
 */
function detectSynonymCycling(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []

  // 常见同义词对
  const synonymPairs = [
    ['important', 'crucial', 'vital', 'essential', 'significant'],
    ['big', 'large', 'huge', 'massive', 'enormous'],
    ['good', 'great', 'excellent', 'outstanding', 'remarkable'],
    ['problem', 'issue', 'challenge', 'concern', 'obstacle'],
    ['start', 'begin', 'commence', 'initiate', 'launch'],
    ['end', 'finish', 'complete', 'conclude', 'finalize'],
    ['help', 'assist', 'aid', 'support', 'facilitate'],
    ['use', 'utilize', 'employ', 'leverage', 'exploit'],
    ['make', 'create', 'produce', 'generate', 'craft'],
    ['think', 'believe', 'consider', 'deem', 'regard'],
  ]

  for (const group of synonymPairs) {
    const found: { word: string; index: number }[] = []
    for (const word of group) {
      const regex = new RegExp(`\\b${word}\\b`, 'gi')
      let match: RegExpExecArray | null
      while ((match = regex.exec(text)) !== null) {
        found.push({ word: match[0], index: match.index })
        if (match[0].length === 0) {
          regex.lastIndex = match.index + 1
        }
      }
    }

    // 按位置排序
    found.sort((a, b) => a.index - b.index)

    // 在50个字符范围内出现2个及以上不同同义词
    for (let i = 0; i < found.length; i++) {
      const cluster = [found[i]]
      for (let j = i + 1; j < found.length; j++) {
        if (found[j].index - found[i].index <= 50) {
          cluster.push(found[j])
        } else {
          break
        }
      }

      // 检查是否有不同的词
      const uniqueWords = new Set(cluster.map((f) => f.word.toLowerCase()))
      if (uniqueWords.size >= 2) {
        const start = cluster[0].index
        const end = cluster[cluster.length - 1].index + cluster[cluster.length - 1].word.length
        detections.push({
          patternId: 'synonym-cycling',
          category: 'style',
          severity: 'P2',
          matchedText: text.slice(start, end),
          position: [start, end],
          suggestion: '避免在同一句中轮换使用同义词',
        })
        i += cluster.length - 1
      }
    }
  }

  return detections
}

/**
 * 检测统一段落长度
 */
function detectUniformParagraphs(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0)

  if (paragraphs.length < 3) {
    return detections
  }

  const sentenceCounts = paragraphs.map((p) => {
    const sentences = p.split(/[.!?。！？]+/).filter((s) => s.trim().length > 0)
    return sentences.length
  })

  // 检测段落长度是否过于相似（标准差小于1）
  const avg = sentenceCounts.reduce((a, b) => a + b, 0) / sentenceCounts.length
  const variance = sentenceCounts.reduce((sum, count) => sum + Math.pow(count - avg, 2), 0) / sentenceCounts.length
  const stdDev = Math.sqrt(variance)

  if (stdDev < 1 && avg > 2) {
    const firstPara = text.indexOf(paragraphs[1])
    detections.push({
      patternId: 'uniform-paragraph',
      category: 'structure',
      severity: 'P2',
      matchedText: paragraphs[1].slice(0, 50),
      position: [firstPara, firstPara + 50],
      suggestion: '段落长度过于统一，尝试变化段落结构',
    })
  }

  return detections
}

/**
 * 检测粗体过度使用
 */
function detectBoldOveruse(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []
  const boldMatches = text.match(/(\*\*|__)(.+?)\1/g)

  if (boldMatches && boldMatches.length > 3) {
    const firstMatch = boldMatches[0]
    const index = text.indexOf(firstMatch)
    detections.push({
      patternId: 'bold-overuse',
      category: 'structure',
      severity: 'P2',
      matchedText: firstMatch,
      position: [index, index + firstMatch.length],
      suggestion: `全文使用了${boldMatches.length}处粗体，建议减少使用`,
    })
  }

  return detections
}

/**
 * 检测Emoji过度使用
 */
function detectEmojiOveruse(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []
  const emojiRegex = /[\u{1F300}-\u{1F9FF}]/gu
  const emojis = text.match(emojiRegex)

  if (emojis && emojis.length > 3) {
    const firstEmoji = emojis[0]
    const index = text.indexOf(firstEmoji)
    detections.push({
      patternId: 'emoji-overuse',
      category: 'style',
      severity: 'P2',
      matchedText: firstEmoji,
      position: [index, index + firstEmoji.length],
      suggestion: `全文使用了${emojis.length}个emoji，建议减少使用`,
    })
  }

  return detections
}

/**
 * 检测中文 AI 写作模式
 * 使用 constants.ts 中的 AI_PATTERNS (36 条规则)
 * 与 DETECTION_RULES 去重：跳过纯英文匹配（已由英文规则处理）
 */
function detectChinesePatterns(text: string): PatternDetection[] {
  const detections: PatternDetection[] = []

  if (!/[一-鿿]/.test(text)) {
    return detections
  }

  for (const pattern of AI_PATTERNS) {
    const flags = pattern.pattern.flags.includes('g')
      ? pattern.pattern.flags
      : pattern.pattern.flags + 'g'
    const regex = new RegExp(pattern.pattern.source, flags)
    let match: RegExpExecArray | null

    while ((match = regex.exec(text)) !== null) {
      // 去重：跳过纯 ASCII 英文匹配（DETECTION_RULES 已处理英文词）
      // 允许中文、全角标点、CJK 字符等通过
      if (match[0].length > 0 && /^[a-zA-Z\s]+$/.test(match[0])) {
        continue
      }

      detections.push({
        patternId: pattern.id,
        category: pattern.category,
        severity: pattern.severity,
        matchedText: match[0],
        position: [match.index, match.index + match[0].length],
        suggestion: pattern.fix,
      })

      if (match[0].length === 0) {
        regex.lastIndex = match.index + 1
      }
    }
  }

  return detections
}

/**
 * 按严重程度统计模式数量
 */
export function countPatternBySeverity(detections: PatternDetection[]): Record<string, number> {
  const counts: Record<string, number> = {
    P0: 0,
    P1: 0,
    P2: 0,
  }

  for (const detection of detections) {
    counts[detection.severity] = (counts[detection.severity] || 0) + 1
  }

  return counts
}
