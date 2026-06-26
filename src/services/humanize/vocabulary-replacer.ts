import { RewriteMode, VocabularyReplacement } from '../../shared/types'

// ========== Tier 1: 始终替换 ==========
export const TIER1_REPLACEMENTS: VocabularyReplacement[] = [
  { word: 'leverage', tier: 1, replacement: 'use' },
  { word: 'commence', tier: 1, replacement: 'start' },
  { word: 'utilize', tier: 1, replacement: 'use' },
  { word: 'endeavor', tier: 1, replacement: 'try' },
  { word: 'facilitate', tier: 1, replacement: 'help' },
  { word: 'implement', tier: 1, replacement: 'do' },
  { word: 'optimize', tier: 1, replacement: 'improve' },
  { word: 'streamline', tier: 1, replacement: 'simplify' },
  { word: 'enhance', tier: 1, replacement: 'improve' },
  { word: 'foster', tier: 1, replacement: 'encourage' },
  { word: 'initiate', tier: 1, replacement: 'start' },
  { word: 'demonstrate', tier: 1, replacement: 'show' },
  { word: 'acquire', tier: 1, replacement: 'get' },
  { word: 'establish', tier: 1, replacement: 'set' },
  { word: 'maintain', tier: 1, replacement: 'keep' },
  { word: 'investigate', tier: 1, replacement: 'look into' },
  { word: 'determine', tier: 1, replacement: 'find out' },
  { word: 'identify', tier: 1, replacement: 'find' },
  { word: 'obtain', tier: 1, replacement: 'get' },
  { word: 'generate', tier: 1, replacement: 'create' },
]

// ========== Tier 2: 聚类时替换（>=2个同段落） ==========
export const TIER2_WORDS = [
  'robust',
  'seamless',
  'cutting-edge',
  'innovative',
  'transformative',
  'holistic',
]

const TIER2_MAP: Record<string, string> = {
  robust: 'strong',
  seamless: 'smooth',
  'cutting-edge': 'new',
  innovative: 'new',
  transformative: 'important',
  holistic: 'complete',
}

// ========== Tier 3: 高密度时替换（>=3个全文） ==========
export const TIER3_WORDS = [
  'delve',
  'tapestry',
  'landscape',
  'navigate',
  'paradigm',
  'journey',
  'realm',
]

const TIER3_MAP: Record<string, string> = {
  delve: 'explore',
  tapestry: 'mix',
  landscape: 'scene',
  navigate: 'handle',
  paradigm: 'model',
  journey: 'process',
  realm: 'area',
}

export interface ReplacementResult {
  text: string
  replacements: Array<{
    original: string
    replacement: string
    tier: number
    position: number
  }>
}

/**
 * 执行分层词汇替换
 *
 * - Tier 1: 始终替换所有出现
 * - Tier 2: 按段落统计，同段落 >=2 个时替换该段落内所有 Tier 2 词
 * - Tier 3: 全文统计，>=3 个时替换全文所有 Tier 3 词
 */
export function replaceVocabulary(
  text: string,
  platform?: string,
  rewriteMode: RewriteMode = 'light',
): ReplacementResult {
  let result = text
  const replacements: ReplacementResult['replacements'] = []

  // 先处理 Tier 1（始终替换）
  for (const { word, replacement } of TIER1_REPLACEMENTS) {
    const searchRegex = new RegExp(`\\b${word}\\b`, 'gi')
    let match: RegExpExecArray | null
    while ((match = searchRegex.exec(result)) !== null) {
      // 零长度匹配防护，避免死循环
      if (match[0].length === 0) {
        searchRegex.lastIndex = match.index + 1
        continue
      }
      const pos = match.index
      const original = match[0]
      // 执行替换（只替换当前匹配位置）
      result = result.slice(0, pos) + replacement + result.slice(pos + original.length)
      replacements.push({
        original,
        replacement,
        tier: 1,
        position: pos,
      })
      // 从替换后的位置继续搜索
      searchRegex.lastIndex = pos + replacement.length
    }
  }

  if (rewriteMode === 'light') {
    replacements.sort((a, b) => a.position - b.position)
    return { text: result, replacements }
  }

  // 处理 Tier 2（按段落聚类）
  const paragraphs = result.split(/\n/)
  let currentOffset = 0
  for (const para of paragraphs) {
    // 统计当前段落中的 Tier 2 词
    const foundInPara: { word: string; index: number }[] = []
    for (const word of TIER2_WORDS) {
      const regex = new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'gi')
      let match: RegExpExecArray | null
      while ((match = regex.exec(para)) !== null) {
        foundInPara.push({ word: match[0], index: match.index })
      }
    }

    // 如果同段落 >= 2 个，替换该段落内所有 Tier 2 词
    if (foundInPara.length >= 2) {
      // 按位置倒序替换，避免位置偏移
      foundInPara.sort((a, b) => b.index - a.index)
      for (const { word, index } of foundInPara) {
        const replacement = TIER2_MAP[word.toLowerCase()]
        if (replacement) {
          const absolutePos = currentOffset + index
          result = result.slice(0, absolutePos) + replacement + result.slice(absolutePos + word.length)
          replacements.push({
            original: word,
            replacement,
            tier: 2,
            position: absolutePos,
          })
        }
      }
    }
    currentOffset += para.length + 1 // +1 for newline
  }

  // 处理 Tier 3（全文密度）
  const foundTier3: { word: string; index: number }[] = []
  for (const word of TIER3_WORDS) {
    const regex = new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'gi')
    let match: RegExpExecArray | null
    while ((match = regex.exec(result)) !== null) {
      foundTier3.push({ word: match[0], index: match.index })
    }
  }

  // 如果全文 >= 3 个，替换所有 Tier 3 词
  if (foundTier3.length >= 3) {
    // 按位置倒序替换
    foundTier3.sort((a, b) => b.index - a.index)
    for (const { word, index } of foundTier3) {
      const replacement = TIER3_MAP[word.toLowerCase()]
      if (replacement) {
        result = result.slice(0, index) + replacement + result.slice(index + word.length)
        replacements.push({
          original: word,
          replacement,
          tier: 3,
          position: index,
        })
      }
    }
  }

  // 中文词汇和搭配替换
  const cnResult = replaceChineseVocabulary(result, platform)
  if (cnResult.text !== result) {
    result = cnResult.text
    replacements.push(...cnResult.replacements)
  }

  // 按位置排序 replacements
  replacements.sort((a, b) => a.position - b.position)

  return { text: result, replacements }
}

// ========== 中文替换词表 ==========

const CN_TIER1_REPLACEMENTS: Array<{ word: string; replacement: string }> = [
  // AI 高频连接词 → 替换为更自然的表达（不直接删除，避免句子断裂）
  { word: '此外，', replacement: '另外，' },
  { word: '此外', replacement: '另外' },
  { word: '值得注意的是，', replacement: '有个点要提一下，' },
  { word: '值得注意的是', replacement: '需要说一下' },
  { word: '更重要的是，', replacement: '关键在于，' },
  { word: '更重要的是', replacement: '关键是' },
  { word: '不仅如此，', replacement: '而且，' },
  { word: '不仅如此', replacement: '而且' },
  { word: '除此之外，', replacement: '还有，' },
  { word: '除此之外', replacement: '还有' },
  { word: '有趣的是，', replacement: '有意思的是，' },
  { word: '有趣的是', replacement: '有意思的是' },
  { word: '令人惊讶的是，', replacement: '没想到，' },
  { word: '令人惊讶的是', replacement: '没想到' },
  { word: '总的来说，', replacement: '大体上，' },
  { word: '总的来说', replacement: '大体上' },
  { word: '综上所述，', replacement: '整体来看，' },
  { word: '综上所述', replacement: '整体来看' },
  { word: '总而言之，', replacement: '说白了，' },
  { word: '总而言之', replacement: '说白了' },
  { word: '一言以蔽之，', replacement: '简单说，' },
  { word: '一言以蔽之', replacement: '简单说' },
  // AI 限定词 → 替换为更口语的表达
  { word: '毋庸置疑，', replacement: '确实，' },
  { word: '毋庸置疑', replacement: '确实' },
  { word: '不可否认，', replacement: '确实，' },
  { word: '不可否认', replacement: '确实' },
  { word: '必须承认，', replacement: '老实说，' },
  { word: '必须承认', replacement: '老实说' },
  { word: '显而易见，', replacement: '很清楚，' },
  { word: '显而易见', replacement: '很清楚' },
  { word: '众所周知，', replacement: '大家都知道，' },
  { word: '众所周知', replacement: '大家都知道' },
  { word: '毫无疑问，', replacement: '当然，' },
  { word: '毫无疑问', replacement: '当然' },
  { word: '平心而论，', replacement: '说实话，' },
  { word: '平心而论', replacement: '说实话' },
  // AI 结尾词
  { word: '让我们一起', replacement: '我们可以一起' },
  { word: '期待着', replacement: '等着' },
  { word: '相信在不久的将来', replacement: '估计很快' },
  { word: '相信未来', replacement: '以后应该' },
  // AI 开头模式
  { word: '在这个时代，', replacement: '现在，' },
  { word: '随着时代的发展，', replacement: '这些年，' },
  { word: '在当今社会，', replacement: '在现在这个社会，' },
  { word: '在当今', replacement: '在现在' },
  { word: '在现代社会中，', replacement: '在现在，' },
  { word: '面对日益', replacement: '如今' },
  // AI 描述性短语
  { word: '深度解析', replacement: '仔细看看' },
  { word: '全方位', replacement: '各方面' },
  { word: '多维度', replacement: '多个角度' },
  { word: '深入探讨', replacement: '好好聊聊' },
  { word: '广泛关注', replacement: '很多人盯着' },
  { word: '深刻认识', replacement: '真正理解' },
  { word: '积极探索', replacement: '试着去做' },
  { word: '系统性地', replacement: '按部就班地' },
  { word: '全面覆盖', replacement: '都包括了' },
  { word: '持续优化', replacement: '不断改进' },
  { word: '高效运转', replacement: '跑得挺顺' },
  { word: '精准把握', replacement: '准确抓住' },
  { word: '深度融合', replacement: '结合得很紧' },
  // 学术模板词
  { word: '旨在', replacement: '为了' },
  { word: '着力于', replacement: '重点在' },
  { word: '致力于', replacement: '努力去做' },
  { word: '聚焦于', replacement: '集中在' },
  { word: '立足于', replacement: '基于' },
  { word: '着眼于', replacement: '考虑到' },
  { word: '为核心', replacement: '为重点' },
  { word: '为抓手', replacement: '为突破口' },
  { word: '为引领', replacement: '带头' },
  // 冗余动词（中优先级补全）
  { word: '进行了深入的', replacement: '认真' },
  { word: '取得了显著的', replacement: '有了明显的' },
  { word: '取得了重要的', replacement: '有了重要的' },
  { word: '得到了广泛的', replacement: '广泛' },
  { word: '取得了', replacement: '有了' },
  { word: '得到了', replacement: '拿到' },
  { word: '通过开展', replacement: '通过' },
  { word: '通过进行', replacement: '通过' },
  // 补充 AI 连接词
  { word: '与此同时，', replacement: '同时，' },
  { word: '另一方面，', replacement: '另外，' },
  { word: '换句话说，', replacement: '也就是说，' },
  { word: '具体而言，', replacement: '具体来说，' },
  { word: '事实上，', replacement: '其实，' },
  { word: '实际上，', replacement: '其实，' },
  { word: '从某种意义上说，', replacement: '说白了，' },
  { word: '通常情况下，', replacement: '通常，' },
]

const CN_TIER2_WORDS: string[] = [
  '赋能', '闭环', '抓手', '颗粒度', '底层逻辑',
  '顶层设计', '生态化反', '组合拳', '引爆点', '风口',
  '赛道', '维度', '矩阵', '触点', '链路',
  '护城河', '打法', '势能', '心智', '沉淀',
]

const CN_TIER2_MAP: Record<string, string> = {
  '赋能': '支持',
  '闭环': '完整流程',
  '抓手': '切入点',
  '颗粒度': '精细程度',
  '底层逻辑': '基本道理',
  '顶层设计': '整体规划',
  '生态化反': '协同',
  '组合拳': '一套方法',
  '引爆点': '突破口',
  '风口': '机会',
  '赛道': '领域',
  '维度': '角度',
  '矩阵': '体系',
  '触点': '接触点',
  '链路': '路径',
  '护城河': '优势',
  '打法': '策略',
  '势能': '动力',
  '心智': '认知',
  '沉淀': '积累',
}

const COLLOCATION_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /进行优化/g, replacement: '改一改' },
  { pattern: /取得成效/g, replacement: '有点效果' },
  { pattern: /开展研究/g, replacement: '研究一下' },
  { pattern: /进行分析/g, replacement: '分析一下' },
  { pattern: /实施改进/g, replacement: '改一改' },
  { pattern: /作出贡献/g, replacement: '帮了忙' },
  { pattern: /提供帮助/g, replacement: '帮了一把' },
  { pattern: /实现突破/g, replacement: '有了进展' },
  { pattern: /推动发展/g, replacement: '往前推了推' },
  { pattern: /提升能力/g, replacement: '水平提高了' },
  { pattern: /加强建设/g, replacement: '好好弄' },
  { pattern: /深化合作/g, replacement: '一起干' },
  { pattern: /推进工作/g, replacement: '做事' },
  { pattern: /落实措施/g, replacement: '做到位' },
  { pattern: /加大力度/g, replacement: '多花点力气' },
  { pattern: /取得显著/g, replacement: '有了明显的' },
  { pattern: /发挥着重要的作用/g, replacement: '挺重要的' },
  { pattern: /发挥了重要作用/g, replacement: '起了大作用' },
  { pattern: /具有重大意义/g, replacement: '很重要' },
  { pattern: /产生积极影响/g, replacement: '有好处' },
  { pattern: /得到广泛应用/g, replacement: '用得很多' },
  { pattern: /引起广泛关注/g, replacement: '很多人注意到了' },
  { pattern: /形成良好/g, replacement: '有了不错的' },
  { pattern: /呈现良好/g, replacement: '表现得不错' },
  { pattern: /保持良好/g, replacement: '一直不错' },
  { pattern: /不断完善/g, replacement: '越来越好' },
  { pattern: /持续推进/g, replacement: '一直在做' },
  { pattern: /深度融合/g, replacement: '结合得很紧' },
  { pattern: /高效协同/g, replacement: '配合得好' },
  { pattern: /精准定位/g, replacement: '找准了方向' },
  // 学术模板搭配
  { pattern: /发挥着.*?的作用/g, replacement: '挺重要的' },
  { pattern: /具有.*?意义/g, replacement: '很重要' },
  { pattern: /为.*?提供了.*?基础/g, replacement: '打好了底子' },
  { pattern: /在.*?方面取得了.*?进展/g, replacement: '在$1上有了进展' },
  { pattern: /对.*?产生了.*?影响/g, replacement: '对结果有影响' },
  { pattern: /基于以上分析/g, replacement: '从上面这些来看' },
  // AI 描述性搭配
  { pattern: /进行了深入/g, replacement: '认真做了' },
  { pattern: /开展了全面/g, replacement: '做了一轮完整的' },
  { pattern: /实现了全面/g, replacement: '做到了全面的' },
  { pattern: /提供了有力/g, replacement: '给了有力的' },
  { pattern: /打下了坚实/g, replacement: '打好了底子' },
  { pattern: /给出了详尽/g, replacement: '给出了详细的' },
  { pattern: /展现了良好/g, replacement: '表现得不错' },
  { pattern: /取得了丰硕/g, replacement: '收获很大' },
  // 句式模板
  { pattern: /从.*?角度来看/g, replacement: '从一边看' },
  { pattern: /通过.*?方式实现/g, replacement: '靠这个做到的' },
  { pattern: /在.*?过程中/g, replacement: '在做的过程中' },
  { pattern: /随着.*?不断/g, replacement: '在一点点' },
  { pattern: /为了.*?目标/g, replacement: '为了这个事' },
  { pattern: /围绕.*?展开/g, replacement: '围着这个做' },
  { pattern: /以.*?为基础/g, replacement: '在这个基础上' },
  { pattern: /针对.*?进行了/g, replacement: '对着这个做了' },
  // 冗余动词搭配（中优先级补全）
  { pattern: /进行了分析/g, replacement: '分析了' },
  { pattern: /进行了研究/g, replacement: '研究了' },
  { pattern: /进行了讨论/g, replacement: '讨论了' },
  { pattern: /取得了成果/g, replacement: '有了成果' },
  { pattern: /取得了进展/g, replacement: '有了进展' },
  { pattern: /得到了提升/g, replacement: '提高了' },
  { pattern: /得到了改善/g, replacement: '变好了' },
]

// LinkedIn 保留专业术语，不替换这些词
const PROFESSIONAL_ALLOWLIST = new Set([
  '战略', '实施', '推进', '发展', '创新', '合作', '管理',
  '建设', '研究', '分析', '优化', '提升', '完善',
])

// 小红书/朋友圈/微博 替换为更口语化的版本
const CASUAL_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /非常好/g, replacement: '挺好的' },
  { pattern: /很重要/g, replacement: '挺关键的' },
  { pattern: /提供了/g, replacement: '给了' },
  { pattern: /获得了/g, replacement: '拿到了' },
  { pattern: /实现了/g, replacement: '做到了' },
  { pattern: /表现出色/g, replacement: '做得不错' },
  { pattern: /取得成功/g, replacement: '搞定了' },
  { pattern: /具有重要意义/g, replacement: '挺重要的' },
  { pattern: /日益增长/g, replacement: '越来越多' },
  { pattern: /蓬勃发展/g, replacement: '发展得不错' },
]

// Twitter/微博 跳过搭配替换（字数紧张时搭配替换可能增加字数）
const SKIP_COLLOCATION_PLATFORMS = new Set(['twitter', 'weibo'])

/**
 * 执行中文词汇和搭配替换
 * 在 replaceVocabulary() 内部调用
 */
function replaceChineseVocabulary(text: string, platform?: string): { text: string; replacements: ReplacementResult['replacements'] } {
  let result = text
  const replacements: ReplacementResult['replacements'] = []

  // 快速判断：是否包含中文
  if (!/[一-鿿]/.test(text)) {
    return { text: result, replacements }
  }

  // 中文 Tier 1：始终替换
  for (const { word, replacement } of CN_TIER1_REPLACEMENTS) {
    let searchIndex = 0
    while (true) {
      const idx = result.indexOf(word, searchIndex)
      if (idx === -1) break

      result = result.slice(0, idx) + replacement + result.slice(idx + word.length)
      replacements.push({
        original: word,
        replacement: replacement || '(删除)',
        tier: 1,
        position: idx,
      })
      searchIndex = idx + Math.max(replacement.length, 1)
    }
  }

  // 中文 Tier 2：段落聚类替换
  const paragraphs = result.split(/\n/)
  let currentOffset = 0
  for (const para of paragraphs) {
    const foundInPara: { word: string; index: number }[] = []
    for (const word of CN_TIER2_WORDS) {
      let searchIdx = 0
      while (true) {
        const idx = para.indexOf(word, searchIdx)
        if (idx === -1) break
        foundInPara.push({ word, index: idx })
        searchIdx = idx + word.length
      }
    }

    // 段落内 >= 2 个黑话触发替换
    if (foundInPara.length >= 2) {
      foundInPara.sort((a, b) => b.index - a.index)
      for (const { word, index } of foundInPara) {
        // LinkedIn 保留专业术语
        if (platform === 'linkedin' && PROFESSIONAL_ALLOWLIST.has(word)) continue
        const repl = CN_TIER2_MAP[word]
        if (repl) {
          const absolutePos = currentOffset + index
          result = result.slice(0, absolutePos) + repl + result.slice(absolutePos + word.length)
          replacements.push({
            original: word,
            replacement: repl,
            tier: 2,
            position: absolutePos,
          })
        }
      }
    }
    currentOffset += para.length + 1
  }

  // 搭配替换（替换所有匹配，非仅首次）
  // Twitter/微博 跳过搭配替换
  if (!platform || !SKIP_COLLOCATION_PLATFORMS.has(platform)) {
  for (const { pattern, replacement } of COLLOCATION_REPLACEMENTS) {
    const regex = new RegExp(pattern.source, pattern.flags)
    let match: RegExpExecArray | null
    while ((match = regex.exec(result)) !== null) {
      const pos = match.index
      result = result.slice(0, pos) + replacement + result.slice(pos + match[0].length)
      replacements.push({
        original: match[0],
        replacement,
        tier: 2,
        position: pos,
      })
      regex.lastIndex = pos + replacement.length
    }
  }
  } // end SKIP_COLLOCATION_PLATFORMS guard

  // LinkedIn: 跳过专业术语的替换（恢复被错误替换的专业词汇）
  // 这里通过在 Tier 2 替换中跳过 allowlist 来实现（已在上方处理）

  // 小红书/朋友圈/微博: 口语化替换（替换所有匹配）
  if (platform === 'xiaohongshu' || platform === 'moments' || platform === 'weibo') {
    for (const { pattern, replacement } of CASUAL_REPLACEMENTS) {
      const regex = new RegExp(pattern.source, pattern.flags)
      let match: RegExpExecArray | null
      while ((match = regex.exec(result)) !== null) {
        const pos = match.index
        result = result.slice(0, pos) + replacement + result.slice(pos + match[0].length)
        replacements.push({
          original: match[0],
          replacement,
          tier: 2,
          position: pos,
        })
        regex.lastIndex = pos + replacement.length
      }
    }
  }

  replacements.sort((a, b) => a.position - b.position)

  // 清理连续标点：删除替换产生的双逗号、句号+逗号等
  result = result
    .replace(/[，,]{2,}/g, '，')
    .replace(/[。.][，,]/g, '。')
    .replace(/[，,][。.]/g, '。')
    .replace(/^[，,。.]/, '')

  return { text: result, replacements }
}
