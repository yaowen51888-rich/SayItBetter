import { HumanizeInput, PatternDetection, RewriteMode, StatisticsReport } from '../../shared/types'
import { TONE_PRESETS } from '../../shared/constants'
import { computeStatisticsReport } from './statistics-detector'
import { getRewriteMode } from './fidelity-validator'

// ========== 平台规则 ==========

const PLATFORM_RULES: Record<string, string> = {
  twitter: `## 平台特性：Twitter/X
- 该平台对 AI 痕迹极度敏感，字数限制 280 字
- 必须像真人发推：短、直接、有态度
- 禁止使用总结句、过渡词、空洞形容词
- 句子要短促有力，可以不完整（省略主语）
- 允许使用缩写和口语化表达
- 不要用"首先...其次..."结构，推文不需要论点展开`,

  weibo: `## 平台特性：微博
- 该平台对 AI 痕迹极度敏感，字数限制 140 字
- 需要网感和热度感，像随手发的感想
- 可以用流行语和网络表达，但不要刻意
- 禁止使用总结句、模板化结构
- 不要过度使用感叹号`,

  xiaohongshu: `## 平台特性：小红书
- 该平台对 AI 痕迹较为敏感，建议 1000 字内
- 风格轻松有温度，像朋友分享体验
- 允许使用 emoji（每段最多 2 个），但不要堆砌
- 分段要短（每段 2-3 句），便于手机阅读
- 避免"首先...其次..."结构，用自然过渡`,

  linkedin: `## 平台特性：LinkedIn
- 该平台对 AI 痕迹较为敏感，建议 3000 字内
- 保持专业克制，但不要像论文
- 段落清晰有逻辑，但避免工整到每段结构一致
- 允许使用专业术语，但不用互联网黑话
- 不要以"总之"或"综上所述"结尾`,

  moments: `## 平台特性：朋友圈
- 该平台对 AI 痕迹容忍度较高
- 像随手记录生活，越随意越好
- 短句为主，不用长篇大论
- 允许省略主语、不完整句子
- 不要写总结句，不要升华主题`,

  zhihu: `## 平台特性：知乎
- 该平台对 AI 痕迹容忍度较高，长文为主
- 需要有观点和论据，但不要用模板化论证结构
- 允许使用逻辑连接词（但、因此、因为），但不要堆砌
- 论证可以不完整，像聊天而非写论文
- 允许保留一些长句，长短交替更自然`,

  toutiao: `## 平台特性：今日头条
- 该平台对 AI 痕迹较为敏感，建议 2000 字内
- 标题要直接有信息量，不要"震惊体"
- 内容要有具体信息和数据，避免空洞论述
- 段落要短，便于手机阅读
- 不要用"值得注意的是"、"不可忽视"等 AI 标志词`,

  wechat: `## 平台特性：微信公众号
- 该平台对 AI 痕迹容忍度较高，长文为主
- 允许段落间使用小标题，但标题要口语化
- 允许保留较完整的段落结构
- 保持信息密度，避免水字数
- 结尾不要写"关注我获取更多"之类的 AI 标志句`,
}

export function getPlatformRules(platform: string): string {
  return PLATFORM_RULES[platform] || PLATFORM_RULES.linkedin
}

function getTonePrompt(toneId?: string): string {
  if (!toneId) {
    return ''
  }
  const tone = TONE_PRESETS.find(t => t.id === toneId)
  return tone?.prompt || ''
}

function buildDeletionConstraints(mode: RewriteMode): string {
  if (mode === 'light') {
    return `**严禁删减原文内容、段落或句子**——只能改写，不能省略。输出字数不得少于原文的 90%`
  }
  return `可以删除明显的 AI filler（总结句、空洞形容词、机械过渡词），但不得删除核心事实、数据、专有名词和用户原意。输出字数建议不少于原文的 75%，允许因删除 filler 而低于 90%`
}

function buildRewriteModeRules(mode: RewriteMode): string {
  const rules: Record<RewriteMode, string> = {
    light: `## 改写强度：轻度润色（默认）
- 只修复病句、AI 痕迹、轻微词汇和句式问题
- 不调整段落顺序，不合并段落，不拆散原有段落
- 不新增事实、数据、案例、观点或背景信息
- 不删除具体信息，包括数字、时间、地点、链接、专有名词和用户原有细节
- 不把用户原稿改成平台模板文案，保留用户自己的表达习惯`,
    platform: `## 改写强度：平台适配
- 可以按目标平台调整语气、句式和局部篇幅
- 尽量保留原段落顺序，只在明显影响平台阅读时做小幅压缩
- 不新增事实、数据、案例、观点或背景信息
- 不删除具体信息，包括数字、时间、地点、链接、专有名词和用户原有细节
- 平台化表达不能覆盖用户自己的核心表达风格`,
    deep: `## 改写强度：深度重写
- 可以调整结构，可以重写开头和结尾，可以重排表达重点
- 仍然必须保留原文核心事实、数据、观点和专有名词
- 不新增未经原文支持的事实、数据、案例或结论
- 如果需要压缩内容，优先压缩重复表达，不删除关键细节`,
  }

  return `\n${rules[mode]}\n`
}

/**
 * 作者文风段。优先级明确写在标题里：文风只管表达习惯，
 * 不能越过用户为本次运行明确选择的平台规则、语气和改写强度
 */
function buildAuthorStyleSection(authorStyle?: string): string {
  if (!authorStyle) return ''
  return `\n## 作者文风（在满足平台规则、语气要求和改写强度的前提下尽量保持）
以下特征提取自作者本人的文字，改写时保持这些表达习惯：
${authorStyle}
`
}

// ========== 统计约束 ==========

function buildStatisticalConstraints(report: StatisticsReport): string {
  const constraints: string[] = []

  if (report.burstiness.isAISignal) {
    const targetCV = Math.max(report.burstiness.cv + 0.15, 0.35).toFixed(2)
    constraints.push(
      `- 句子长度变异系数当前为 ${report.burstiness.cv.toFixed(2)}，目标 >${targetCV}。` +
      `必须有至少 2 处连续两句长度差 >15 字。不要让所有句子长度相近。`
    )
  }

  if (report.sentenceStarterDiversity.isAISignal) {
    const starters = report.sentenceStarterDiversity.topStarters.slice(0, 3).join('、')
    constraints.push(
      `- 句首多样性不足，高频句首词为"${starters}"。每段至少用 3 种不同的句首方式。`
    )
  }

  if (report.structuralParticleDensity.isAISignal) {
    constraints.push(
      `- "的/地/得"密度过高（${(report.structuralParticleDensity.density * 100).toFixed(1)}%）。` +
      `减少使用，改用"名词直接修饰"或"动词短语"。`
    )
  }

  if (report.lexicalDiversity.isAISignal) {
    constraints.push(
      `- 词汇多样性异常高（TTR=${report.lexicalDiversity.ttr.toFixed(2)}），AI 倾向用更多不同词汇但缺乏自然重复。` +
      `允许适度重复使用常见词，像真人一样不会刻意回避重复。`
    )
  }

  if (report.perplexity.isAISignal) {
    constraints.push(
      `- 用词过于可预测（熵值 ${report.perplexity.value.toFixed(2)}），增加不常见但自然的表达方式。`
    )
  }

  return constraints.length > 0
    ? `\n## 统计约束（必须遵守）\n${constraints.join('\n')}\n`
    : ''
}

// ========== 问题格式化 ==========

export function formatDetectedIssues(detections: PatternDetection[]): string {
  if (detections.length === 0) {
    return '未检测到明显的 AI 写作痕迹。请保持原文自然风格即可。'
  }

  const lines = detections.map((d, i) => {
    const severityLabel = d.severity === 'P0' ? '【致命】' : d.severity === 'P1' ? '【明显】' : '【轻微】'
    const categoryLabel = d.category === 'structure' ? '结构' : d.category === 'vocabulary' ? '词汇' : '风格'
    return `${i + 1}. ${severityLabel}[${categoryLabel}] "${d.matchedText.slice(0, 40)}${d.matchedText.length > 40 ? '...' : ''}" → ${d.suggestion}`
  })

  return lines.join('\n')
}

// ========== Prompt 构建 ==========

/**
 * 构建定向改写 Prompt（检测驱动，发送全部检测问题）
 */
export function buildTargetedPrompt(input: HumanizeInput, detectedIssues: string): string {
  const platformRules = getPlatformRules(input.platform)
  const tonePrompt = getTonePrompt(input.tone)
  const rewriteModeRules = buildRewriteModeRules(getRewriteMode(input))
  const statsReport = computeStatisticsReport(input.text, input.platform)
  const statsConstraints = buildStatisticalConstraints(statsReport)

  return `你是一位资深编辑。以下文本被检测出含有 AI 写作痕迹，请逐条修复。

## 平台规则
${platformRules}

## 语气要求
${tonePrompt}
${rewriteModeRules}
${statsConstraints}
## 检测到的 AI 痕迹（必须逐条修复）
${detectedIssues}

## 待处理文本

${input.text}

## 输出要求
1. 修复上述所有检测到的问题
2. 保持原文核心信息和观点不变
3. ${buildDeletionConstraints(getRewriteMode(input))}
4. 不要添加新的 AI 痕迹（如总结句、空洞形容词），但正常的过渡词和连接语可以保留
5. 输出只包含改写后的纯文本，不要解释修改原因
6. 不要添加标题、编号或 markdown 格式
7. 保留原文的段落结构，每个段落都必须保留，段落之间用空行分隔

改写后的文本：`
}

/**
 * 构建聚焦改写 Prompt（只发送最严重的 N 条问题，减少 AI 认知负担）
 */
export function buildFocusedPrompt(
  input: HumanizeInput,
  detections: PatternDetection[],
  maxIssues: number = 8
): string {
  // 按严重性排序：P0 > P1 > P2
  const severityOrder: Record<string, number> = { P0: 0, P1: 1, P2: 2 }
  const sorted = [...detections].sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  )
  const topIssues = sorted.slice(0, maxIssues)

  const platformRules = getPlatformRules(input.platform)
  const tonePrompt = getTonePrompt(input.tone)
  const rewriteModeRules = buildRewriteModeRules(getRewriteMode(input))
  const authorStyleSection = buildAuthorStyleSection(input.authorStyle)

  // 统计约束只在有 isAISignal 时才追加
  const statsReport = computeStatisticsReport(input.text, input.platform)
  const statsConstraints = buildStatisticalConstraints(statsReport)

  const issueList = topIssues.map((d, i) => {
    const severityLabel = d.severity === 'P0' ? '【致命】' : d.severity === 'P1' ? '【明显】' : '【轻微】'
    const categoryLabel = d.category === 'structure' ? '结构' : d.category === 'vocabulary' ? '词汇' : '风格'
    return `${i + 1}. ${severityLabel}[${categoryLabel}] "${d.matchedText.slice(0, 40)}${d.matchedText.length > 40 ? '...' : ''}" → ${d.suggestion}`
  }).join('\n')

  return `你是一位资深编辑。以下文本被检测出含有 AI 写作痕迹，请逐条修复。

## 平台规则
${platformRules}

## 语气要求
${tonePrompt}
${authorStyleSection}${rewriteModeRules}
${statsConstraints}
## 检测到的 AI 痕迹（必须逐条修复，共 ${topIssues.length} 条）
${issueList}

## 待处理文本

${input.text}

## 输出要求
1. 修复上述所有检测到的问题
2. 保持原文核心信息和观点不变
3. ${buildDeletionConstraints(getRewriteMode(input))}
4. 不要添加新的 AI 痕迹（如总结句、空洞形容词），但正常的过渡词和连接语可以保留
5. 输出只包含改写后的纯文本，不要解释修改原因
6. 不要添加标题、编号或 markdown 格式
7. 保留原文的段落结构，每个段落都必须保留，段落之间用空行分隔

改写后的文本：`
}

/**
 * 构建迭代改写 Prompt
 *
 * @param authorStyle 作者文风约束行。迭代轮同样要带上，否则多轮改写后文风会漂回通用腔
 */
export function buildIterationPrompt(
  currentText: string,
  remainingDetections: PatternDetection[],
  iteration: number,
  platform?: string,
  rewriteMode: RewriteMode = 'light',
  authorStyle?: string,
): string {
  const issues = formatDetectedIssues(remainingDetections)
  const statsReport = computeStatisticsReport(currentText, platform)
  const statsConstraints = buildStatisticalConstraints(statsReport)
  const rewriteModeRules = buildRewriteModeRules(rewriteMode)
  const authorStyleSection = buildAuthorStyleSection(authorStyle)

  return `以下文本经过第 ${iteration} 轮改写后仍检测到 AI 痕迹，请进一步修复。
${rewriteModeRules}
${authorStyleSection}${statsConstraints}
## 仍存在的问题
${issues}

## 当前文本

${currentText}

## 输出要求
1. 修复上述剩余问题
2. 保持内容自然流畅
3. ${buildDeletionConstraints(rewriteMode)}
4. 输出纯文本，不要解释
5. 保留所有段落，段落之间用空行分隔

改写后的文本：`
}

/**
 * 构建带上下文的片段改写 Prompt
 */
export function buildChunkPrompt(
  input: HumanizeInput,
  chunk: string,
  prevChunkTail: string,
  detectedIssues: string
): string {
  const platformRules = getPlatformRules(input.platform)
  const tonePrompt = getTonePrompt(input.tone)
  const rewriteModeRules = buildRewriteModeRules(getRewriteMode(input))
  const authorStyleSection = buildAuthorStyleSection(input.authorStyle)
  const statsReport = computeStatisticsReport(chunk, input.platform)
  const statsConstraints = buildStatisticalConstraints(statsReport)

  const contextPart = prevChunkTail
    ? `## 前文结尾（保持连贯性）\n${prevChunkTail}\n`
    : ''

  return `你是一位资深编辑。请改写以下文本片段，保持与前文的连贯性。

${contextPart}## 平台规则
${platformRules}

## 语气要求
${tonePrompt}
${authorStyleSection}${rewriteModeRules}
${statsConstraints}
## 检测到的 AI 痕迹（修复属于当前片段的问题）
${detectedIssues}

## 当前片段

${chunk}

## 输出要求
1. 修复检测到的 AI 痕迹
2. 保持与前文的语气和风格一致
3. ${buildDeletionConstraints(getRewriteMode(input))}
4. 输出只包含改写后的纯文本
5. 不要添加标题、编号或 markdown 格式
6. 保留原文的所有段落，段落之间用空行分隔

改写后的文本：`
}
