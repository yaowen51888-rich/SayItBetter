import { FeedbackOutcome, FeedbackStatVector } from '../shared/types'

// 标定输入：仅用 outcome + platform + 改写后特征向量（FeedbackRecord 结构兼容）
export interface CalibRecord {
  outcome: FeedbackOutcome
  platform: string
  stats: { rewritten: FeedbackStatVector }
}

export interface MetricProposal {
  metric: keyof FeedbackStatVector
  proposed: number
  sampleCount: { positive: number; negative: number }
  classMeans: { positive: number; negative: number }
}

export interface PlatformProposal {
  platform: string
  metrics: MetricProposal[]
}

export interface CalibrateOptions {
  // ponytail: 默认 5；样本太少不出提议，避免噪声驱动阈值漂移
  minSamplesPerClass?: number
}

const METRICS: Array<keyof FeedbackStatVector> = [
  'perplexity',
  'burstiness',
  'lexicalDiversity',
  'sentenceStarterEntropy',
  'structuralParticleDensity',
]

function mean(xs: number[]): number {
  if (xs.length === 0) return 0
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

/**
 * 离线阈值标定：按平台 + outcome 分组，每指标取两类均值的中点作为提议阈值。
 * 方向无需硬编码——midpoint 天然落在两类中心之间。
 *
 * ponytail: midpoint-of-means = 等方差、单峰假设下的朴素贝叶斯决策边界；
 *           类重叠 / 双峰时会误分。升级路径：经验 ROC 上取 Youden's J。
 * 任一类样本 < minSamplesPerClass 的 (平台, 指标) 不出提议。
 */
export function calibrateThresholds(
  records: CalibRecord[],
  opts: CalibrateOptions = {},
): PlatformProposal[] {
  const minPerClass = opts.minSamplesPerClass ?? 5

  const byPlatform = new Map<string, CalibRecord[]>()
  for (const r of records) {
    const arr = byPlatform.get(r.platform) ?? []
    arr.push(r)
    byPlatform.set(r.platform, arr)
  }

  const proposals: PlatformProposal[] = []
  for (const [platform, recs] of byPlatform) {
    const metrics: MetricProposal[] = []
    for (const metric of METRICS) {
      const pos = recs.filter((r) => r.outcome === 'positive').map((r) => r.stats.rewritten[metric])
      const neg = recs.filter((r) => r.outcome === 'negative').map((r) => r.stats.rewritten[metric])
      if (pos.length < minPerClass || neg.length < minPerClass) continue
      const meanPos = mean(pos)
      const meanNeg = mean(neg)
      metrics.push({
        metric,
        proposed: (meanPos + meanNeg) / 2,
        sampleCount: { positive: pos.length, negative: neg.length },
        classMeans: { positive: meanPos, negative: meanNeg },
      })
    }
    if (metrics.length > 0) {
      proposals.push({ platform, metrics })
    }
  }

  return proposals
}
