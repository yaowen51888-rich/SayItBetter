import { PostProcessResult, RewriteMode } from '../../shared/types'

const MERGE_TOTAL_THRESHOLD = 20
const LONG_SENTENCE_THRESHOLD = 80

/**
 * 平台后处理配置
 * - mergeEnabled/mergeThreshold: 短句合并开关和总长阈值
 * - splitEnabled/splitThreshold: 长句拆分开关和字数阈值
 * - reorderEnabled: 从句重排开关
 * - maxEmojiCount: 允许的 emoji 数量上限
 */
const PLATFORM_POST_CONFIG: Record<string, {
  mergeEnabled: boolean
  mergeThreshold: number
  splitEnabled: boolean
  splitThreshold: number
  reorderEnabled: boolean
  maxEmojiCount: number
}> = {
  twitter:     { mergeEnabled: true,  mergeThreshold: 25, splitEnabled: true,  splitThreshold: 50,  reorderEnabled: false, maxEmojiCount: 2 },
  weibo:       { mergeEnabled: true,  mergeThreshold: 25, splitEnabled: true,  splitThreshold: 50,  reorderEnabled: false, maxEmojiCount: 2 },
  xiaohongshu: { mergeEnabled: true,  mergeThreshold: 20, splitEnabled: true,  splitThreshold: 60,  reorderEnabled: true,  maxEmojiCount: 5 },
  linkedin:    { mergeEnabled: false, mergeThreshold: 20, splitEnabled: true,  splitThreshold: 80,  reorderEnabled: false, maxEmojiCount: 0 },
  moments:     { mergeEnabled: false, mergeThreshold: 20, splitEnabled: false, splitThreshold: 80,  reorderEnabled: true,  maxEmojiCount: 3 },
  zhihu:       { mergeEnabled: false, mergeThreshold: 20, splitEnabled: true,  splitThreshold: 100, reorderEnabled: true,  maxEmojiCount: 0 },
  toutiao:     { mergeEnabled: true,  mergeThreshold: 20, splitEnabled: true,  splitThreshold: 60,  reorderEnabled: false, maxEmojiCount: 0 },
  wechat:      { mergeEnabled: false, mergeThreshold: 20, splitEnabled: true,  splitThreshold: 100, reorderEnabled: true,  maxEmojiCount: 0 },
}

const DEFAULT_POST_CONFIG = PLATFORM_POST_CONFIG.linkedin

/**
 * 平台是否允许保留 emoji（后处理会裁掉超出上限的部分）
 * 未指定平台时按允许处理，供设置页预览等无平台语境的场景使用
 */
export function platformAllowsEmoji(platform?: string): boolean {
  if (!platform) return true
  return (PLATFORM_POST_CONFIG[platform] || DEFAULT_POST_CONFIG).maxEmojiCount > 0
}

/**
 * 句式操控主入口
 */
export function postProcess(
  text: string,
  platform?: string,
  rewriteMode: RewriteMode = 'light',
): PostProcessResult {
  const operations: PostProcessResult['operations'] = []
  let result = text

  const config = (platform && PLATFORM_POST_CONFIG[platform]) || DEFAULT_POST_CONFIG

  if (rewriteMode === 'light') {
    return {
      text: trimEmojis(result, config.maxEmojiCount),
      operations,
    }
  }

  // 仅对包含中文的文本执行句式操控
  if (!/[一-鿿]/.test(text)) {
    return { text: result, operations }
  }

  // 1. 合并短句
  if (config.mergeEnabled) {
    const mergeResult = mergeShortSentences(result, config.mergeThreshold)
    if (mergeResult.text !== result) {
      operations.push(...mergeResult.operations)
      result = mergeResult.text
    }
  }

  // 2. 拆分长句
  if (config.splitEnabled) {
    const splitResult = splitLongSentences(result, config.splitThreshold)
    if (splitResult.text !== result) {
      operations.push(...splitResult.operations)
      result = splitResult.text
    }
  }

  // 3. 从句重排（概率触发）
  if (config.reorderEnabled) {
    const reorderResult = reorderClauses(result)
    if (reorderResult.text !== result) {
      operations.push(...reorderResult.operations)
      result = reorderResult.text
    }
  }

  // 4. Emoji 裁剪
  const trimmedResult = trimEmojis(result, config.maxEmojiCount)
  if (trimmedResult !== result) {
    result = trimmedResult
  }

  return { text: result, operations }
}

/**
 * 合并相邻短句：两句总长 < 20 字且都 < 8 字时，用逗号连接
 * 使用正则替换而非 split/rebuild，避免标点分配错误
 */
function mergeShortSentences(text: string, maxTotal: number = MERGE_TOTAL_THRESHOLD): PostProcessResult {
  const operations: PostProcessResult['operations'] = []
  let result = text

  // 匹配：短句 + 句末标点 + 短句，其中两句都 < 8 字且总长 < maxTotal
  const shortPairRegex = /([^\n。！？]{1,7})[。！？]+([^\n。！？]{1,7})[。！？]+/g
  let match: RegExpExecArray | null

  while ((match = shortPairRegex.exec(result)) !== null) {
    const first = match[1].trim()
    const second = match[2].trim()
    // 安全检查：确保两个部分确实都是短句
    if (first.length > 0 && second.length > 0 && first.length + second.length < maxTotal) {
      const replacement = first + '，' + second + '。'
      result = result.slice(0, match.index) + replacement + result.slice(match.index + match[0].length)
      operations.push({
        type: 'merge-sentences',
        position: match.index,
        description: `合并短句: "${first}" + "${second}" → "${first}，${second}"`,
      })
      // 重置搜索位置到替换后的位置
      shortPairRegex.lastIndex = match.index + replacement.length
    }
  }

  return { text: result, operations }
}

/**
 * 拆分长句：单句 > 80 字时，在逗号/顿号位置切分
 */
function splitLongSentences(text: string, threshold: number = LONG_SENTENCE_THRESHOLD): PostProcessResult {
  const operations: PostProcessResult['operations'] = []

  // 按句号/问号/感叹号切分句子
  const sentenceEndRegex = /[。！？]/g
  const sentences: { text: string; end: string; index: number }[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = sentenceEndRegex.exec(text)) !== null) {
    const sentenceText = text.slice(lastIndex, match.index)
    if (sentenceText.trim().length > 0) {
      sentences.push({
        text: sentenceText,
        end: match[0],
        index: lastIndex,
      })
    }
    lastIndex = match.index + 1
  }
  // 处理最后一段（可能没有句号）
  const lastPart = text.slice(lastIndex)
  if (lastPart.trim().length > 0) {
    sentences.push({
      text: lastPart,
      end: '',
      index: lastIndex,
    })
  }

  let result = ''
  let offset = 0

  for (const sentence of sentences) {
    if (sentence.text.length > threshold) {
      // 在逗号/分号位置切分，找到最接近中间的分割点
      const splitPoints: number[] = []
      const commaRegex = /[，,；;、]/g
      let commaMatch: RegExpExecArray | null
      while ((commaMatch = commaRegex.exec(sentence.text)) !== null) {
        splitPoints.push(commaMatch.index)
      }

      if (splitPoints.length >= 1) {
        // 找最接近中间的分割点
        const midPoint = sentence.text.length / 2
        const bestSplit = splitPoints.reduce((prev, curr) =>
          Math.abs(curr - midPoint) < Math.abs(prev - midPoint) ? curr : prev
        )

        const firstPart = sentence.text.slice(0, bestSplit)
        const secondPart = sentence.text.slice(bestSplit + 1) // 跳过分隔符

        result += firstPart + '。' + secondPart + sentence.end

        operations.push({
          type: 'split-sentence',
          position: sentence.index + offset,
          description: `拆分长句(${sentence.text.length}字) 在位置${bestSplit}处切分`,
        })

        // 补偿切分增加的字符（。 替换 ，/；增加 0-1 字符）
        offset += 0
      } else {
        result += sentence.text + sentence.end
      }
    } else {
      result += sentence.text + sentence.end
    }
  }

  return { text: result, operations }
}

/**
 * 裁剪多余 emoji，保留前 maxCount 个
 */
function trimEmojis(text: string, maxCount: number): string {
  if (maxCount < 0) return text

  const emojiRegex = /[\u{1F300}-\u{1F9FF}]/gu
  const emojis: { char: string; index: number }[] = []
  let match: RegExpExecArray | null

  while ((match = emojiRegex.exec(text)) !== null) {
    emojis.push({ char: match[0], index: match.index })
  }

  if (emojis.length <= maxCount) return text

  const toRemove = emojis.slice(maxCount)
  let result = text
  for (let i = toRemove.length - 1; i >= 0; i--) {
    const { index, char } = toRemove[i]
    result = result.slice(0, index) + result.slice(index + char.length)
  }

  return result
}

/**
 * 简单确定性哈希（用于可复现的随机决策）
 */
function simpleHash(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash |= 0 // Convert to 32bit integer
  }
  return Math.abs(hash)
}

/**
 * 从句重排：检测对仗结构，以 30% 概率交换前后顺序
 */
function reorderClauses(text: string): PostProcessResult {
  const operations: PostProcessResult['operations'] = []

  const patterns: Array<{ regex: RegExp; reorder: (m: RegExpExecArray) => string }> = [
    {
      // 虽然...但是... → 但是...虽然...
      regex: /(虽然|尽管|固然)([^，。！？]{2,30})[，,](但是|可是|然而|但|不过)([^。！？]{2,30})/g,
      reorder: (m) => m[3] + m[4] + '，' + m[1] + m[2],
    },
    {
      // 不仅...而且... → 而且...不仅...
      regex: /(不仅|不但)([^，。！？]{2,30})[，,](而且|并且|还|也)([^。！？]{2,30})/g,
      reorder: (m) => m[3] + m[4] + '，' + m[1] + m[2],
    },
    {
      // 一方面...另一方面... → 另一方面...一方面...
      regex: /(一方面)([^，。！？]{2,30})[，,](另一方面)([^。！？]{2,30})/g,
      reorder: (m) => m[3] + m[4] + '，' + m[1] + m[2],
    },
  ]

  let result = text

  for (const { regex, reorder } of patterns) {
    // 基于文本内容哈希决定是否触发（确定性，可复现）
    const hash = simpleHash(result)
    if (hash % 10 >= 3) continue // 约 30% 概率

    const re = new RegExp(regex.source, regex.flags)
    let match: RegExpExecArray | null

    while ((match = re.exec(result)) !== null) {
      // 只替换第一次匹配，避免大规模改动
      const replacement = reorder(match)
      if (replacement !== match[0]) {
        result = result.slice(0, match.index) + replacement + result.slice(match.index + match[0].length)

        operations.push({
          type: 'reorder-clause',
          position: match.index,
          description: `从句重排: "${match[0].slice(0, 30)}..." → "${replacement.slice(0, 30)}..."`,
        })
        break
      }
    }
  }

  return { text: result, operations }
}
