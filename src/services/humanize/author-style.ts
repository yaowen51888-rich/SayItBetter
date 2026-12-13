import { platformAllowsEmoji } from './post-processor'

/**
 * 作者文风提取：从作者本人写的样本中，纯本地提取可执行的文风特征。
 *
 * 不调用 AI，样本原文不会离开浏览器——发给模型的只有这里得出的统计结论。
 * 返回的每一行既是设置页的预览文案，也是直接注入 prompt 的约束行。
 */

/** 样本至少需要的汉字数；低于此值统计特征不可靠，直接忽略 */
export const MIN_AUTHOR_SAMPLE_CHARS = 80

const CJK_CHARS = /[一-鿿]/g
// 与 pattern-detector / post-processor 使用同一段 emoji 区间，保证「检测、裁剪、文风」口径一致
const EMOJIS = /[\u{1F300}-\u{1F9FF}]/gu

// 语气词与口头禅。超/巨/贼 只在作程度副词时计入（排除 超市/巨大/乌贼 等复合词）；
// 对了/话说 必须出现在句首才算口头禅（排除 说对了/有话说）
// ponytail: 人工词表，覆盖不到个人自造的口头禅；不够用时再升级为「用 LLM 把样本蒸馏成文风画像」
const MARKERS: Array<{ label: string; pattern: RegExp }> = [
  { label: '哈哈', pattern: /哈哈/g },
  { label: '笑死', pattern: /笑死/g },
  { label: '绝了', pattern: /绝了/g },
  { label: '好家伙', pattern: /好家伙/g },
  { label: '天哪', pattern: /天哪|天呐/g },
  { label: '真的', pattern: /真的/g },
  { label: '其实', pattern: /其实/g },
  { label: '感觉', pattern: /感觉/g },
  { label: '觉得', pattern: /觉得/g },
  { label: '反正', pattern: /反正/g },
  { label: '确实', pattern: /确实/g },
  { label: '然后', pattern: /然后/g },
  { label: '说白了', pattern: /说白了/g },
  { label: '讲真', pattern: /讲真/g },
  { label: '说实话', pattern: /说实话/g },
  { label: '话说', pattern: /(?:^|[。！？!?\n…，,])话说/gm },
  { label: '对了', pattern: /(?:^|[。！？!?\n…，,])对了/gm },
  { label: '直接', pattern: /直接/g },
  { label: '搞', pattern: /搞/g },
  { label: '弄', pattern: /弄/g },
  { label: '超', pattern: /超(?!(?:市|过|出|级|人|载|速|时|频|标|额|支|越|脱|然|导|常|凡|群))/g },
  { label: '巨', pattern: /巨(?!(?:大|头|额|型|变|幅|星|作))/g },
  { label: '贼', pattern: /贼(?!(?:船|眉|窝|影|喊|头))/g },
  { label: '吧', pattern: /吧/g },
  { label: '呢', pattern: /呢/g },
  { label: '啊', pattern: /啊/g },
  { label: '呀', pattern: /呀/g },
  { label: '嘛', pattern: /嘛/g },
  { label: '啦', pattern: /啦/g },
  { label: '诶', pattern: /诶|欸/g },
  { label: '哦', pattern: /哦/g },
  { label: '哎', pattern: /哎|唉/g },
  { label: '呜呜', pattern: /呜呜/g },
]

const count = (text: string, pattern: RegExp): number => (text.match(pattern) ?? []).length
const quote = (words: string[]): string => words.map((word) => `「${word}」`).join('')

/** 按句读和换行切句；小数点（如 3.5）不切 */
function splitSentences(text: string): string[] {
  return text
    .split(/[。！？!?]+|(?<!\d)\.(?!\d)|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function rhythmTrait(lengths: number[]): string | null {
  if (lengths.length < 4) return null
  const mean = lengths.reduce((sum, length) => sum + length, 0) / lengths.length
  const std = Math.sqrt(
    lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / lengths.length,
  )
  const level = mean <= 12 ? '句子很短' : mean <= 22 ? '句子偏短' : mean <= 35 ? '句长适中' : '句子偏长'

  // 长短句变化只在明显时才提：样本本身句长均匀时不加约束，避免与「提高句长变异」的去 AI 约束互相打架
  const variation =
    std / mean >= 0.5
      ? `，长短句交替明显（短句约 ${Math.min(...lengths)} 字，长句约 ${Math.max(...lengths)} 字）`
      : ''
  return `句子节奏：${level}，平均每句约 ${Math.round(mean)} 字${variation}`
}

function paragraphTrait(lines: string[]): string | null {
  if (lines.length < 3) return null
  const avg = lines.reduce((sum, line) => sum + line.length, 0) / lines.length
  const level = avg <= 25 ? '分段很碎，常一句一段' : avg <= 60 ? '段落偏短' : '段落偏长'
  return `分段习惯：${level}（平均每段约 ${Math.round(avg)} 字）`
}

function punctuationTrait(
  text: string,
  lines: string[],
  sentenceLengths: number[],
): string | null {
  const perHundred = (n: number) => (n / text.length) * 100
  const questions = count(text, /[？?]/g)
  const exclamations = count(text, /[！!]/g)
  const commas = count(text, /[，,]/g)
  const parts: string[] = []

  // 逗号多有两种人：口语化的短分句连缀，和书面语的长句多分句。措辞要分开，否则会给出错误的文风暗示
  if (sentenceLengths.length >= 3 && commas / sentenceLengths.length >= 2) {
    const perSentence = Math.round(commas / sentenceLengths.length)
    const meanLength = sentenceLengths.reduce((sum, length) => sum + length, 0) / sentenceLengths.length
    parts.push(
      meanLength > 25
        ? `多用逗号把多个分句串成长句（平均每句约 ${perSentence} 个逗号）`
        : `爱用逗号连缀短分句（平均每句约 ${perSentence} 个逗号）`,
    )
  }
  if (lines.length >= 4) {
    const withPeriod = lines.filter((line) => line.endsWith('。')).length / lines.length
    if (withPeriod <= 0.3) parts.push('句尾常不加句号')
    else if (withPeriod >= 0.9) parts.push('句尾都加句号')
  }
  if (questions >= 2 && perHundred(questions) >= 0.3) parts.push('爱用问句和反问')
  if (exclamations === 0) parts.push('不用感叹号')
  else if (perHundred(exclamations) >= 0.5) parts.push('常用感叹号')
  if (count(text, /…+|\.{3,}/g) >= 2) parts.push('常用省略号')
  if (count(text, /——+|—/g) >= 2) parts.push('常用破折号')
  if (count(text, /[～~]/g) >= 1) parts.push('会用波浪号「～」')

  return parts.length ? `标点习惯：${parts.slice(0, 4).join('；')}` : null
}

function markerTrait(text: string, cjkCount: number): string | null {
  // 样本越长，单次出现越可能是偶然：计入所需的最少次数随样本长度提高
  const minCount = Math.max(1, Math.round(cjkCount / 200))
  const markers = MARKERS
    .map(({ label, pattern }) => ({ label, count: count(text, pattern) }))
    .filter((marker) => marker.count >= minCount)
    // 每 100 个汉字出现 1 次以上算「常用」，否则算「偶尔」
    .map((marker) => ({ label: marker.label, common: (marker.count / cjkCount) * 100 >= 1 }))
    .sort((a, b) => Number(b.common) - Number(a.common))
    .slice(0, 6)

  const common = markers.filter((marker) => marker.common).map((marker) => marker.label)
  const occasional = markers.filter((marker) => !marker.common).map((marker) => marker.label)
  if (common.length === 0 && occasional.length === 0) return null

  const parts: string[] = []
  if (common.length) parts.push(`常用${quote(common)}`)
  if (occasional.length) parts.push(`偶尔带${quote(occasional)}`)
  return `口头禅和语气词：${parts.join('，')}`
}

function pronounTrait(text: string, cjkCount: number): string | null {
  const parts: string[] = []
  const selfCount = count(text, /我/g)
  if (selfCount >= 2) {
    parts.push(`${(selfCount / cjkCount) * 100 >= 1 ? '多用' : '偶尔用'}第一人称「我」`)
  }
  const colloquial = ['咱们', '咱', '俺'].find((word) => text.includes(word))
  if (colloquial) parts.push(`会用「${colloquial}」`)
  if (count(text, /[您你]/g) >= 2) parts.push('直接对读者说话（「你」）')
  // 「大家」不算：它多数时候是第三人称泛指（如「大家都不习惯」），不是在称呼读者
  const audience = ['姐妹们', '家人们', '宝子们', '朋友们', 'uu们', '各位'].find((word) =>
    text.includes(word),
  )
  if (audience) parts.push(`称呼读者「${audience}」`)

  if (parts.length) return `人称习惯：${parts.join('，')}`
  return selfCount === 0 && cjkCount >= 200 ? '人称习惯：不用第一人称，偏旁观口吻' : null
}

function emojiTrait(text: string, platform?: string): string | null {
  // 平台不允许 emoji 时不提这条，避免与平台规则、后处理裁剪互相矛盾
  if (!platformAllowsEmoji(platform)) return null
  const rate = ((text.match(EMOJIS) ?? []).length / text.length) * 100
  const level = rate === 0 ? '不用' : rate < 0.3 ? '很少用' : rate <= 1 ? '偶尔用' : '常用'
  return `emoji 使用习惯：${level} emoji`
}

/**
 * 提取作者文风特征。样本不足（汉字数低于 MIN_AUTHOR_SAMPLE_CHARS）时返回空数组
 *
 * @param platform 目标平台，用于剔除与平台规则冲突的特征（如平台禁用 emoji）
 */
export function extractAuthorStyleTraits(samples: string, platform?: string): string[] {
  const text = samples.trim()
  const cjkCount = count(text, CJK_CHARS)
  if (cjkCount < MIN_AUTHOR_SAMPLE_CHARS) return []

  const sentences = splitSentences(text).map((sentence) => sentence.replace(/\s+/g, ''))
  const lengths = sentences.map((sentence) => sentence.length)
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)

  return [
    rhythmTrait(lengths),
    paragraphTrait(lines),
    punctuationTrait(text, lines, lengths),
    markerTrait(text, cjkCount),
    pronounTrait(text, cjkCount),
    emojiTrait(text, platform),
  ].filter((trait): trait is string => trait !== null)
}

/**
 * 生成可直接注入 prompt 的作者文风约束行；样本不足时返回 undefined
 */
export function buildAuthorStylePrompt(
  samples: string,
  platform?: string,
): string | undefined {
  const traits = extractAuthorStyleTraits(samples, platform)
  return traits.length ? traits.map((trait) => `- ${trait}`).join('\n') : undefined
}
