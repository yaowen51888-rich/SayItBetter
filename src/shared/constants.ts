import { RewriteMode, ToneConfig } from './types'

// AI 提供商配置
export const APP_VERSION = '0.1.2'

export const AI_PROVIDERS = {
  deepseek: {
    name: 'DeepSeek',
    displayName: 'DeepSeek',
    model: 'deepseek-v4-pro',
    models: ['deepseek-v4-pro', 'deepseek-chat', 'deepseek-reasoner'],
    apiUrl: 'https://api.deepseek.com/v1/chat/completions',
    apiKeyUrl: 'https://platform.deepseek.com/api_keys',
    format: 'openai',
  },
  openai: {
    name: 'OpenAI',
    displayName: 'OpenAI (GPT-5.4)',
    model: 'gpt-5.4-mini',
    models: ['gpt-5.4-mini', 'gpt-5.4', 'gpt-4o', 'gpt-4o-mini'],
    apiUrl: 'https://api.openai.com/v1/chat/completions',
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    format: 'openai',
  },
  claude: {
    name: 'Claude',
    displayName: 'Anthropic (Claude 4.6)',
    model: 'claude-sonnet-4-6',
    // Anthropic 无 /models 端点，仅静态清单 + 手填
    models: ['claude-sonnet-4-6', 'claude-opus-4-8', 'claude-haiku-4-5', 'claude-3-5-sonnet'],
    apiUrl: 'https://api.anthropic.com/v1/messages',
    apiKeyUrl: 'https://console.anthropic.com/',
    format: 'claude',
  },
  qwen: {
    name: 'Qwen',
    displayName: '通义千问 (阿里云)',
    model: 'qwen3.6-flash',
    models: ['qwen3.6-flash', 'qwen3.6-plus', 'qwen-max', 'qwen-plus', 'qwen-turbo'],
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    apiKeyUrl: 'https://dashscope.console.aliyun.com/apiKey',
    format: 'openai',
  },
  glm: {
    name: 'GLM',
    displayName: '智谱 GLM',
    model: 'glm-5.2',
    models: ['glm-5.2', 'glm-4.7', 'glm-4-flash', 'glm-4-air'],
    apiUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    apiKeyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    format: 'openai',
  },
  wenxin: {
    name: 'Wenxin',
    displayName: '文心一言 (百度千帆)',
    model: 'ernie-4.0-8k',
    // 百度千帆 v2 兼容模式不保证 /models，仅静态清单 + 手填
    models: ['ernie-4.0-8k', 'ernie-4.0-turbo-8k', 'ernie-speed-128k', 'ernie-lite-8k'],
    apiUrl: 'https://qianfan.baidubce.com/v2/chat/completions',
    apiKeyUrl: 'https://console.bce.baidu.com/qianfan/#/qianfan/instance/create',
    format: 'openai',
  },
  kimi: {
    name: 'Kimi',
    displayName: 'Kimi (月之暗面)',
    model: 'kimi-k2.6',
    models: ['kimi-k2.6', 'moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    apiUrl: 'https://api.moonshot.cn/v1/chat/completions',
    apiKeyUrl: 'https://platform.moonshot.cn/console/api-keys',
    format: 'openai',
  },
  doubao: {
    name: 'Doubao',
    displayName: '豆包 (火山云)',
    model: 'doubao-lite',
    models: ['doubao-lite', 'doubao-pro-32k', 'doubao-pro-4k', 'doubao-lite-32k', 'doubao-1.5-pro'],
    apiUrl: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    apiKeyUrl: 'https://console.volcengine.com/ark',
    format: 'openai',
  },
  custom: {
    name: 'Custom',
    displayName: '自定义 API',
    model: 'custom-model',
    models: [],
    apiUrl: '',
    apiKeyUrl: '',
    format: 'openai',
  },
} as const

export type AIProviderKey = keyof typeof AI_PROVIDERS

// 平台配置
export const PLATFORMS = {
  twitter: {
    name: 'Twitter/X',
    maxLength: 280,
    emoji: '🐦',
    promptTemplate: '将以下内容改写为 Twitter 文案，要求：{style}，添加相关标签和emoji。\n\n原文：{content}\n\n改写后的 Twitter 文案：',
    features: {
      autoSplit: true, // 自动分割长推文
      hashtagSuggestion: true, // 标签建议
      emojiOptimization: true, // emoji优化
      toneOptimization: true, // 语气优化
    },
  },
  xiaohongshu: {
    name: '小红书',
    maxLength: 1000,
    emoji: '📕',
    promptTemplate: '将以下内容改写为小红书文案，要求：{style}，添加emoji和吸引人的标题，使用吸睛的词汇。\n\n原文：{content}\n\n改写后的小红书文案：',
    features: {
      attractiveTitle: true, // 吸引人的标题
      hashtagSuggestion: true, // 标签建议
      emojiOptimization: true, // emoji优化
      structureOptimization: true, // 结构优化
    },
  },
  linkedin: {
    name: 'LinkedIn',
    maxLength: 3000,
    emoji: '💼',
    promptTemplate: '将以下内容改写为 LinkedIn 专业文案，要求：{style}，段落清晰，专业语气。\n\n原文：{content}\n\n改写后的 LinkedIn 文案：',
    features: {
      professionalTone: true, // 专业语气
      structureOptimization: true, // 结构优化
      callToAction: true, // 行动呼吁
    },
  },
  moments: {
    name: '朋友圈',
    maxLength: Infinity,
    emoji: '👥',
    promptTemplate: '将以下内容改写为朋友圈文案，要求：{style}，简洁有力，引发共鸣。\n\n原文：{content}\n\n改写后朋友圈文案：',
    features: {
      engagementOptimization: true, // 互动优化
      emojiOptimization: true, // emoji优化
      lengthOptimization: true, // 长度优化
    },
  },
  weibo: {
    name: '微博',
    maxLength: 140,
    emoji: '📱',
    promptTemplate: '将以下内容改写为微博文案，要求：{style}，简洁有力，添加热门话题标签。\n\n原文：{content}\n\n改写后的微博文案：',
    features: {
      hashtagSuggestion: true, // 话题标签
      emojiOptimization: true, // emoji优化
      trendingTopics: true, // 热门话题
    },
  },
  zhihu: {
    name: '知乎',
    maxLength: 10000,
    emoji: '🧠',
    promptTemplate: '将以下内容改写为知乎回答/文章，要求：{style}，逻辑清晰，有深度。\n\n原文：{content}\n\n改写后的知乎内容：',
    features: {
      logicalStructure: true, // 逻辑结构
      professionalTone: true, // 专业语气
      depthOptimization: true, // 深度优化
    },
  },
  toutiao: {
    name: '今日头条',
    maxLength: 2000,
    emoji: '📰',
    promptTemplate: '将以下内容改写为今日头条文章，要求：{style}，标题吸引人，内容有价值。\n\n原文：{content}\n\n改写后的今日头条内容：',
    features: {
      attractiveTitle: true, // 吸引人的标题
      valueContent: true, // 有价值的内容
      seoOptimization: true, // SEO优化
    },
  },
  wechat: {
    name: '微信公众号',
    maxLength: 20000,
    emoji: '💬',
    promptTemplate: '将以下内容改写为微信公众号文章，要求：{style}，排版精美，内容丰富。\n\n原文：{content}\n\n改写后的公众号内容：',
    features: {
      richFormatting: true, // 丰富的排版
      visualOptimization: true, // 视觉优化
      engagementOptimization: true, // 互动优化
    },
  },
} as const

export type PlatformKey = keyof typeof PLATFORMS

/**
 * 多平台对比的上限（含主平台）。
 * 每多一个平台就是一次完整管线（含 Best-of-N），并行路数过多既费 token 也容易触发厂商限流
 */
export const MAX_COMPARE_PLATFORMS = 4

// ========== 平台严格度 ==========

export const PLATFORM_STRICTNESS: Record<PlatformKey, 'strict' | 'standard' | 'loose'> = {
  twitter: 'strict',
  xiaohongshu: 'standard',
  linkedin: 'standard',
  moments: 'loose',
  weibo: 'strict',
  zhihu: 'loose',
  toutiao: 'standard',
  wechat: 'loose',
}

// ========== 语气预设（替代"风格选择"）==========

export const TONE_PRESETS: ToneConfig[] = [
  {
    id: 'casual',
    name: '轻松随意',
    prompt:
      '像和朋友聊天。用"我"表达观点。句子长短变化。避免"此外"、"另外"等过渡词。具体细节比概括描述更好。',
  },
  {
    id: 'direct',
    name: '直截了当',
    prompt:
      '删除所有铺垫和过渡。每句话都要有信息增量。不要总结，不要升华。短句为主。',
  },
  {
    id: 'storytelling',
    name: '故事叙述',
    prompt:
      '用具体场景开头。有时间地点人物。细节能让故事真实。避免总结性陈述，让读者自己得出结论。',
  },
  {
    id: 'professional',
    name: '专业克制',
    prompt:
      '直接、简洁。避免"此外"、"然而"等连接词。用具体事实代替模糊描述。删除"关键"、"重要"等空洞词汇。',
  },
  {
    id: 'humorous',
    name: '幽默风趣',
    prompt:
      '带点锋芒。不刻意搞笑。自嘲比调侃他人更有效。具体场景比抽象说法更有趣。避免"众所周知"、"显然"等词汇。',
  },
  {
    id: 'minimalist',
    name: '极简主义',
    prompt:
      '删除所有不必要的内容。每个字都要有目的。短句为主。不要铺垫、不要过渡、不要总结。',
  },
]

export const DEFAULT_TONE = 'casual'

// ========== 改写强度预设 ==========

export interface RewriteModeOption {
  value: RewriteMode
  label: string
  description: string
}

export const REWRITE_MODE_OPTIONS: RewriteModeOption[] = [
  { value: 'light', label: '轻度润色', description: '保留原文结构，只修复表达和 AI 痕迹' },
  { value: 'platform', label: '平台适配', description: '保留核心内容，按平台调整语气和篇幅' },
  { value: 'deep', label: '深度重写', description: '可能调整结构、顺序、开头和结尾' },
]

export const DEFAULT_REWRITE_MODE: RewriteMode = 'light'

// ========== AI 写作模式（36 条）==========

export const AI_PATTERNS = [
  // ===== 结构类 (12) =====
  {
    id: 'three-part-rule',
    category: 'structure' as const,
    severity: 'P0' as const,
    pattern: /(?:首先[，,].{0,80}?其次[，,].{0,80}?(?:最后|再者|另外|此外)[，,].{0,80}?|第一[，,].{0,60}?第二[，,].{0,60}?第三[，,].{0,60}?)/,
    description: '三段式结构：首先...其次...最后',
    fix: '打破三段式，允许两段或四段，让结构自然流动',
  },
  {
    id: 'in-conclusion',
    category: 'structure' as const,
    severity: 'P0' as const,
    pattern: /(?:总而言之|综上所述|总的来说|一言以蔽之|归根结底)[，,：:]/,
    description: '总结性开头',
    fix: '删除总结句，让内容自己收尾',
  },
  {
    id: 'bullet-overuse',
    category: 'structure' as const,
    severity: 'P1' as const,
    pattern: /(?:^|\n)[•·\-\*]\s+.{10,}(?:\n[•·\-\*]\s+.{10,}){3,}/m,
    description: '过度使用 bullet points',
    fix: '将 bullet 改为连贯段落，或用具体场景替代列表',
  },
  {
    id: 'parallel-structure',
    category: 'structure' as const,
    severity: 'P1' as const,
    pattern: /(?:不仅.{0,60}?而且.{0,60}?|既.{0,40}?又.{0,40}?|虽然.{0,60}?但是.{0,60}?)/,
    description: '对仗工整的并列结构',
    fix: '打破对称，让句子长短不一',
  },
  {
    id: 'rhetorical-question',
    category: 'structure' as const,
    severity: 'P1' as const,
    pattern: /(?:你是否.{0,40}?\?|有没有想过.{0,40}?\?|为什么.{0,40}?\?.{0,40}?(?:因为|其实))/,
    description: '设问+自答结构',
    fix: '直接陈述观点，不要自问自答',
  },
  {
    id: 'progressive-elaboration',
    category: 'structure' as const,
    severity: 'P1' as const,
    pattern: /(?:简单来说|简而言之|通俗来讲)[，,：:].{0,80}?(?:实际上|深入来看|具体而言)/,
    description: '层层递进的解释结构',
    fix: '只说一遍，不要反复解释同一个点',
  },
  {
    id: 'numbered-list',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /(?:^|\n)\d+[.．、]\s+.{5,}(?:\n\d+[.．、]\s+.{5,}){2,}/m,
    description: '编号列表',
    fix: '改为自然段落叙述',
  },
  {
    id: 'definition-then-example',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /(?:所谓|指的是)[，,：:].*?(?:例如|比如|举个例子)/,
    description: '先定义后举例的教科书结构',
    fix: '直接用例子开头，不要先下定义',
  },
  {
    id: 'problem-solution',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /(?:面对.*?问题|在.*?背景下).*?(?:解决方案|应对措施|有效方法)/,
    description: '问题-解决方案模板',
    fix: '直接说做了什么，不要先铺垫问题',
  },
  {
    id: 'compare-contrast',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /(?:与.*?相比|相比之下|不同于).*?(?:而.*?则|但是|然而)/,
    description: '对比结构',
    fix: '只说你想说的那一边',
  },
  {
    id: 'call-to-action-end',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /(?:希望.*?能|让我们一起|期待.*?到来|相信.*?会)[，,！!。]/,
    description: '文末号召式结尾',
    fix: '删掉最后一句号召，让内容自然结束',
  },
  {
    id: 'topic-sentence-heavy',
    category: 'structure' as const,
    severity: 'P2' as const,
    pattern: /^(?:.{10,30}[，,。].{20,80})$/m,
    description: '每段都是主题句+展开',
    fix: '允许段落只有一句话，或没有明确的主题句',
  },

  // ===== 词汇类 (12) =====
  {
    id: 'tier1-business-jargon',
    category: 'vocabulary' as const,
    severity: 'P0' as const,
    pattern: /(?:leverage|commence|utilize|endeavor|facilitate|implement|optimize|streamline|enhance|foster|initiate|demonstrate|acquire|establish|maintain|investigate|determine|identify|obtain|generate)/i,
    description: 'Tier 1 商务套话',
    fix: '替换为日常词汇',
  },
  {
    id: 'tier2-adjectives',
    category: 'vocabulary' as const,
    severity: 'P0' as const,
    pattern: /(?:robust|seamless|cutting-edge|innovative|transformative|holistic)/i,
    description: 'Tier 2 空洞形容词',
    fix: '删除或用具体描述替代',
  },
  {
    id: 'tier3-metaphors',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:delve|tapestry|landscape|navigate|paradigm|journey|realm)/i,
    description: 'Tier 3 隐喻词汇',
    fix: '直接说具体动作或事物',
  },
  {
    id: 'ai-connector-words',
    category: 'vocabulary' as const,
    severity: 'P0' as const,
    pattern: /(?:此外|另外|除此之外|不仅如此|更重要的是|值得注意的是|有趣的是|令人惊讶的是)[，,：:]/,
    description: 'AI 高频连接词',
    fix: '删除连接词，让句子直接衔接',
  },
  {
    id: 'empty-modifiers',
    category: 'vocabulary' as const,
    severity: 'P0' as const,
    pattern: /(?:非常|十分|极其|特别|相当|格外|分外|分外|分外)[地\s]*(?:重要|关键|必要|有意义|有价值|有帮助)/,
    description: '空洞修饰词',
    fix: '删除"非常"等修饰词，或用具体程度替代',
  },
  {
    id: 'vague-attribution',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:许多人|不少人|有人|大家|人们|我们|社会)[都\s]*(?:认为|觉得|知道|意识到|发现)/,
    description: '模糊归因',
    fix: '具体到"我"或具体的人',
  },
  {
    id: 'overused-transitions',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:然而|但是|不过|可是|尽管如此|虽然如此)[，,]/,
    description: '过度使用的转折词',
    fix: '删除转折词，直接说反面观点',
  },
  {
    id: 'formal-openers',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:众所周知|显然|毫无疑问|不可否认|必须承认|平心而论)[，,：:]/,
    description: '正式开场白',
    fix: '直接说观点，不要铺垫',
  },
  {
    id: 'ai-hedging',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:某种程度上|一定程度上|从某种意义上|或多或少|可以说| arguably)/i,
    description: 'AI 式模糊限定',
    fix: '直接陈述，不要 hedging',
  },
  {
    id: 'buzzword-combo',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:赋能|闭环|抓手|颗粒度|底层逻辑|顶层设计|生态化反|组合拳|引爆点|风口|赛道|维度|矩阵|触点|链路)/,
    description: '互联网黑话',
    fix: '用大白话重新表达',
  },
  {
    id: 'abstract-nouns',
    category: 'vocabulary' as const,
    severity: 'P2' as const,
    pattern: /(?:重要性|必要性|可行性|可持续性|创新性|前瞻性|战略性|系统性|全面性|深刻性)/,
    description: '抽象名词堆砌',
    fix: '改为具体动作或结果',
  },
  {
    id: 'passive-voice',
    category: 'vocabulary' as const,
    severity: 'P2' as const,
    pattern: /(?:被|由|得以|受到|得到|获得|遭到|面临)[\s一-龥]{2,10}(?:了|过|着|到)/,
    description: '被动语态',
    fix: '改为主动语态，明确主语',
  },

  // ===== 风格类 (12) =====
  {
    id: 'over-symbolism',
    category: 'style' as const,
    severity: 'P0' as const,
    pattern: /(?:就像.*?一样|如同.*?一般|仿佛.*?似的|恰似|犹如)[，,]/,
    description: '过度象征',
    fix: '删除比喻，直接描述',
  },
  {
    id: 'propaganda-tone',
    category: 'style' as const,
    severity: 'P0' as const,
    pattern: /(?:必将|必将迎来|必将实现|必将走向|必将创造|共同谱写|携手共创|奋力开创|砥砺前行|不忘初心|牢记使命)/,
    description: '宣传语气',
    fix: '用平实语言替代',
  },
  {
    id: 'dash-overuse',
    category: 'style' as const,
    severity: 'P1' as const,
    pattern: /——/,
    description: '破折号过度使用',
    fix: '改为逗号或句号，或直接删除',
  },
  {
    id: 'parenthetical-heavy',
    category: 'style' as const,
    severity: 'P1' as const,
    pattern: /(?:\(.*?\)|（.*?）)/,
    description: '括号过度使用',
    fix: '将括号内容融入正文或删除',
  },
  {
    id: '-ing-analysis',
    category: 'style' as const,
    severity: 'P1' as const,
    pattern: /(?:通过.*?，.*?(?:实现了|达到了|提升了|促进了|推动了|加速了))/,
    description: '以"通过..."开头的肤浅分析',
    fix: '直接说结果，不要铺垫过程',
  },
  {
    id: 'universal-truth',
    category: 'style' as const,
    severity: 'P1' as const,
    pattern: /(?:在这个.*?的时代|面对.*?的挑战|随着.*?的发展|在.*?的背景下)[，,]/,
    description: '宏大叙事开头',
    fix: '从具体的小事或细节开头',
  },
  {
    id: 'perfect-balance',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /(?:一方面.*?另一方面.*?|既要.*?又要.*?|不是.*?而是.*?)/,
    description: '辩证平衡句式',
    fix: '明确站一边，不要和稀泥',
  },
  {
    id: 'exclamation-mark',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /！{1,}/,
    description: '感叹号过度使用',
    fix: '改为句号，或删除',
  },
  {
    id: 'ellipsis',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /……|\.\.\./,
    description: '省略号营造氛围',
    fix: '用句号收尾',
  },
  {
    id: 'emoji-overuse',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /[\u{1F300}-\u{1F9FF}]/gu,
    description: 'emoji 过度使用',
    fix: '删除多余 emoji，最多保留一个',
  },
  {
    id: 'capitalization-shouting',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /[A-Z一-龥]{3,}(?:！|!)/,
    description: '全大写/强调 shouting',
    fix: '改为正常大小写',
  },
  {
    id: 'repetitive-rhythm',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /(?:.{8,15}[，,].{8,15}[，,].{8,15}[，,].{8,15})/,
    description: '句子长度过于均匀',
    fix: '让句子长短变化：长句+短句+超长句',
  },

  // ===== 中优先级补全：P0 关键模式 =====
  {
    id: 'knowledge-cutoff',
    category: 'structure' as const,
    severity: 'P0' as const,
    pattern: /(?:截至\s*20\d\d\s*年|as of my last update|based on available information|根据我的知识|据我所知|截至我的知识|训练数据|cutoff date|knowledge cutoff)/i,
    description: '知识截止声明',
    fix: '删除知识截止声明，直接陈述事实',
  },
  {
    id: 'chatbot-residue',
    category: 'structure' as const,
    severity: 'P0' as const,
    pattern: /(?:希望这有帮助|希望对你有帮助|请告诉我|如果你还有问题|随时问我|如有疑问|欢迎交流|期待你的反馈|Feel free to ask|Let me know|Don't hesitate|Happy to help|Glad to assist)/i,
    description: 'AI 客服式结尾残留',
    fix: '删除客服式结尾，让内容自然结束',
  },
  {
    id: 'sycophantic-tone',
    category: 'style' as const,
    severity: 'P0' as const,
    pattern: /(?:好问题！|非常好的问题|很有价值的问题|您说得完全正确|非常赞同|完全同意|这是一个很好的观点|Great question!|Excellent point!|Well said|Absolutely right|That's a great observation)/i,
    description: '谄媚/过度赞同语气',
    fix: '直接回答，不要过度赞美提问者',
  },
  {
    id: 'meta-discourse',
    category: 'structure' as const,
    severity: 'P0' as const,
    pattern: /(?:In this article,? we will|本文将|在这篇文章中，我们将|接下来我们将|下面我们来|本文旨在|本文试图|本文分析了|本文探讨了|本文介绍了|本文综述了|本文总结了)/i,
    description: '元话语标记（自我指涉）',
    fix: '删除元话语，直接开始论述',
  },

  // ===== 中优先级补全：P1 明显模式 =====
  {
    id: 'chinese-inline-heading',
    category: 'structure' as const,
    severity: 'P1' as const,
    pattern: /(?:挑战与未来展望|总结与展望|背景与意义|现状与问题|方法与结果|结论与建议|优势与不足|理论与实践|历史与现状|国内与国外)/,
    description: '模板化小标题',
    fix: '删除模板小标题，改为自然段落衔接',
  },
  {
    id: 'verbal-tics-cn',
    category: 'style' as const,
    severity: 'P1' as const,
    pattern: /(?:说白了|说到底|总而言之|归根结底|一言以蔽之)/,
    description: '口头禅/填充语',
    fix: '删除口头禅，直接陈述',
  },
  {
    id: 'verbosity-cn',
    category: 'vocabulary' as const,
    severity: 'P1' as const,
    pattern: /(?:由于.{1,30}?的(?:事实|原因)|鉴于.{1,30}?的(?:情况|背景)|就.{1,20}?而言)/,
    description: '冗赘句式',
    fix: '用更简洁的表达替代',
  },

  // ===== 中优先级补全：P2 轻微模式 =====
  {
    id: 'false-scope',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /(?:从.{1,20}到.{1,20}的(?:发展历程|演变|变迁|进程|轨迹|全景|画卷)|跨越.{1,20}的(?:历史|长河|发展))/,
    description: '虚假宏大叙事/历史纵深',
    fix: '聚焦具体时间点，不要铺陈历史',
  },
  {
    id: 'imagine-scenario',
    category: 'style' as const,
    severity: 'P2' as const,
    pattern: /(?:Imagine a world where|Picture this:|设想一下|想象一下|试想|假设有一天)/i,
    description: '假设性场景导入',
    fix: '直接陈述事实，不要假设性开头',
  },
]

// ========== 严重级别说明（仅文档用途）==========
// P0 致命：一眼 AI（三段式、套话、过度象征、宣传语气）
// P1 明显：细读可见（隐喻、AI 连接词、破折号过度、模糊归因）
// P2 轻微：可选修复（编号列表、被动语态、emoji 过度、句子长度均匀）
