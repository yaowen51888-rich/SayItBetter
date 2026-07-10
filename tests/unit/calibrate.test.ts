import { describe, it, expect } from 'vitest'
import { calibrateThresholds, CalibRecord } from '../../src/services/calibrate'

const base = { perplexity: 5, lexicalDiversity: 0.8, sentenceStarterEntropy: 2.5, structuralParticleDensity: 0.03 }
const hiBurst = { ...base, burstiness: 0.5 }
const loBurst = { ...base, burstiness: 0.15 }

function rec(outcome: 'positive' | 'negative', platform: string, v: typeof hiBurst): CalibRecord {
  return { outcome, platform, stats: { rewritten: v } }
}

describe('threshold calibrator', () => {
  it('proposes a threshold between class means when both classes have enough samples', () => {
    const records: CalibRecord[] = [
      ...Array.from({ length: 6 }, () => rec('positive', 'linkedin', hiBurst)),
      ...Array.from({ length: 6 }, () => rec('negative', 'linkedin', loBurst)),
    ]
    const [linkedin] = calibrateThresholds(records)
    const burst = linkedin.metrics.find((m) => m.metric === 'burstiness')!

    expect(burst.classMeans.positive).toBeGreaterThan(burst.classMeans.negative)
    expect(burst.proposed).toBeGreaterThan(0.15)
    expect(burst.proposed).toBeLessThan(0.5)
    expect(burst.sampleCount).toEqual({ positive: 6, negative: 6 })
  })

  it('skips a platform entirely when a class has fewer than minSamplesPerClass', () => {
    const records: CalibRecord[] = [
      ...Array.from({ length: 6 }, () => rec('positive', 'linkedin', hiBurst)),
      rec('negative', 'linkedin', loBurst), // 仅 1 条负样本
    ]
    expect(calibrateThresholds(records)).toHaveLength(0)
  })

  it('groups proposals per platform independently', () => {
    const records: CalibRecord[] = [
      ...Array.from({ length: 5 }, () => rec('positive', 'twitter', hiBurst)),
      ...Array.from({ length: 5 }, () => rec('negative', 'twitter', loBurst)),
      ...Array.from({ length: 5 }, () => rec('positive', 'linkedin', hiBurst)),
      ...Array.from({ length: 5 }, () => rec('negative', 'linkedin', loBurst)),
    ]
    const proposals = calibrateThresholds(records)
    expect(proposals.map((p) => p.platform).sort()).toEqual(['linkedin', 'twitter'])
  })
})
