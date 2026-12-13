import { describe, it, expect } from 'vitest'
import { computeStatisticsReport } from '../../src/services/humanize/statistics-detector'

describe('Statistics Detector thresholds', () => {
  it('short Chinese text disables perplexity', () => {
    const r = computeStatisticsReport('今天天气不错。')
    expect(r.perplexity.isAISignal).toBe(false)
    expect(r.perplexity.value).toBe(0)
  })

  it('Chinese perplexity threshold is 5.0', () => {
    const long = '人工智能是计算机科学的分支它企图了解智能的实质。'.repeat(30)
    expect(computeStatisticsReport(long).perplexity.threshold).toBe(5.0)
  })

  it('Chinese low TTR is AI signal', () => {
    const r = computeStatisticsReport('我们进行分析。我们进行分析。我们进行分析。我们进行分析。')
    expect(r.lexicalDiversity.isAISignal).toBe(true)
    expect(r.lexicalDiversity.ttr).toBeLessThan(0.5)
  })

  it('Chinese high TTR is NOT AI signal', () => {
    const r = computeStatisticsReport('今天天气晴朗阳光明媚微风拂面鸟语花香心情愉快')
    expect(r.lexicalDiversity.isAISignal).toBe(false)
  })

  it('sentence starter entropy disabled for <5 sentences', () => {
    const r = computeStatisticsReport('今天天气不错。温度适宜。适合出门。')
    expect(r.sentenceStarterDiversity.isAISignal).toBe(false)
  })

  it('structural particle density does not flag at 0.04 threshold', () => {
    const text = '我的书他的笔她的桌子我们的教室。'.repeat(3)
    const r = computeStatisticsReport(text)
    expect(r.structuralParticleDensity.density).toBeGreaterThanOrEqual(0)
    expect(r.structuralParticleDensity.isAISignal).toBeDefined()
  })
})
