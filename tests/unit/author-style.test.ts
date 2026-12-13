import { describe, expect, it } from 'vitest'
import {
  buildAuthorStylePrompt,
  extractAuthorStyleTraits,
  MIN_AUTHOR_SAMPLE_CHARS,
} from '../../src/services/humanize/author-style'

// 口语、短句、逗号连缀、句尾不加句号、带口头禅的样本
const CASUAL_SAMPLE = [
  '今天去吃了那家新开的面馆，人巨多，排队排了快四十分钟，差点没耐心',
  '真的绝了，那个汤底超级鲜，面也劲道',
  '我反正下次还去，你们谁要去的话记得早点，你去的话叫我一声',
  '对了，旁边那家奶茶也好喝，随便点的都没踩雷',
  '哈哈我感觉我又要胖了，我真的是管不住嘴',
].join('\n')

describe('extractAuthorStyleTraits', () => {
  it('ignores samples that are too short to be statistically meaningful', () => {
    expect(extractAuthorStyleTraits('')).toEqual([])
    expect(extractAuthorStyleTraits('今天天气不错，去公园走了走')).toEqual([])
    // 非中文样本目前不支持
    expect(extractAuthorStyleTraits('I really love rainy days. '.repeat(20))).toEqual([])
    expect(MIN_AUTHOR_SAMPLE_CHARS).toBeGreaterThan(0)
  })

  it('extracts rhythm, paragraphing, punctuation, catchphrases and pronouns from a casual sample', () => {
    expect(extractAuthorStyleTraits(CASUAL_SAMPLE)).toEqual([
      '句子节奏：句长适中，平均每句约 23 字',
      '分段习惯：分段很碎，常一句一段（平均每段约 23 字）',
      '标点习惯：爱用逗号连缀短分句（平均每句约 2 个逗号）；句尾常不加句号；不用感叹号',
      '口头禅和语气词：常用「真的」，偶尔带「哈哈」「绝了」「感觉」「反正」「对了」',
      '人称习惯：多用第一人称「我」，直接对读者说话（「你」）',
      'emoji 使用习惯：不用 emoji',
    ])
  })

  it('mentions sentence-length variation only when it is pronounced', () => {
    const varied = [
      '我挺喜欢下雨的。',
      '雨天待在屋里看书、喝咖啡，听着窗外淅淅沥沥的声音，整个人都会慢下来，什么烦心事都暂时被搁到一边。',
      '很治愈。',
      '唯一麻烦的是通勤，地铁口到公司那一段路没有遮挡，一不小心裤脚就全湿了，鞋里也能养鱼。',
      '烦。',
    ].join('')

    expect(extractAuthorStyleTraits(varied)[0]).toBe(
      '句子节奏：句子偏短，平均每句约 20 字，长短句交替明显（短句约 1 字，长句约 47 字）',
    )
    // CASUAL_SAMPLE 的句长比较接近，不应给出「长短句交替」的约束
    expect(extractAuthorStyleTraits(CASUAL_SAMPLE)[0]).not.toContain('长短句交替')
  })

  it('does not count decimal points as sentence breaks', () => {
    const sample = [
      '今天下午没事干，就去看了个展，门票是三十五块钱，人不算多但也不少，整体氛围挺好的，逛了差不多两个小时才出来，腿都走酸了',
      '我给这个展打4.5分',
      '下次还想去，打算换个时间段再去一次，避开周末的人流高峰期',
      '累但值得',
    ].join('\n')

    // 四句：59 / 10 / 28 / 4 字。若把 4.5 的小数点当成句号，均值会掉到 20 字
    expect(extractAuthorStyleTraits(sample)[0]).toContain('平均每句约 25 字')
  })

  it('drops the emoji trait on platforms that forbid emoji', () => {
    const sample = [
      `这个展真的超好逛 😀😀😀 我在里面待了一下午，出来的时候腿都走断了 😀😀😀`,
      `展厅很大，动线设计得挺顺的，不会有走回头路的感觉 😀😀`,
      `周边店也好看，忍不住买了个冰箱贴，有点小贵但是喜欢 😀😀`,
      '下次带朋友一起来，她肯定也会喜欢的，这种地方一个人逛有点孤单',
    ].join('\n')

    expect(extractAuthorStyleTraits(sample, 'linkedin').some((t) => t.includes('emoji'))).toBe(false)
    expect(extractAuthorStyleTraits(sample, 'xiaohongshu')).toContain('emoji 使用习惯：常用 emoji')
  })

  it('only counts intensifiers and sentence-initial discourse markers as catchphrases', () => {
    const filler = '周末在家把之前攒的剧清了一部，看到半夜，第二天起来头疼得不行，以后再也不这么熬夜了'
    const sample = [
      '去超市买东西，看到一个大促销，巨大的招牌挂在那儿，我没忍住买了好多',
      '我早就说这个办法行得通，事实证明我说对了',
      '这个超市离我家特别近，东西又全，价格也不算贵，以后应该会常来',
      filler,
      '回来的路上顺便取了快递，是之前网购的书，包装得挺结实的，一点都没磕碰',
    ].join('\n')

    const markers = extractAuthorStyleTraits(sample).find((t) => t.startsWith('口头禅'))

    // 超市/巨大的「超」「巨」不是程度副词；「说对了」里的「对了」不在句首——都不应计入
    expect(markers).toBeUndefined()
  })

  it('describes comma-heavy long sentences as long sentences, not casual comma chains', () => {
    const formal = [
      '这半年带团队做了一次流程重构，最大的体会是，很多看似执行层面的问题，根子都在信息透明度上。',
      '我们把周报从汇报进度改成了暴露风险，前两周大家都不习惯，第三周开始，跨团队的阻塞项明显少了。',
      '复盘的时候有人问我，为什么不是先上工具，是不是认为工具不重要。',
      '我的回答是，工具解决的是记录问题，解决不了大家愿不愿意说真话的问题。',
    ].join('')

    expect(extractAuthorStyleTraits(formal)).toEqual([
      '句子节奏：句子偏长，平均每句约 38 字',
      '标点习惯：多用逗号把多个分句串成长句（平均每句约 3 个逗号）；不用感叹号',
      // 「大家都不习惯」「大家愿不愿意」里的「大家」是泛指，不能判成称呼读者
      '人称习惯：多用第一人称「我」',
      'emoji 使用习惯：不用 emoji',
    ])
  })
})

describe('buildAuthorStylePrompt', () => {
  it('returns undefined when there is nothing to inject', () => {
    expect(buildAuthorStylePrompt('')).toBeUndefined()
    expect(buildAuthorStylePrompt('太短的样本')).toBeUndefined()
  })

  it('formats traits as prompt bullet lines', () => {
    const prompt = buildAuthorStylePrompt(CASUAL_SAMPLE, 'linkedin')

    expect(prompt).toContain('- 口头禅和语气词：常用「真的」')
    expect(prompt!.split('\n').every((line) => line.startsWith('- '))).toBe(true)
  })
})
