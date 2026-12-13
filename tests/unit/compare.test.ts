import { afterEach, describe, expect, it, vi } from 'vitest'
import { runPlatformCompare } from '../../src/services/compare'
import { useInputStore } from '../../src/stores/inputStore'
import { MAX_COMPARE_PLATFORMS } from '../../src/shared/constants'
import type { AuditReport, HumanizeInput, HumanizeResultV2, PlatformKey } from '../../src/shared/types'

const auditReport: AuditReport = {
  issuesFound: [],
  rewriteSummary: '',
  fidelity: {
    rewriteMode: 'light',
    paragraphs: { original: 1, output: 1, changed: false },
    lengthRatio: 1,
    missingFacts: [],
    wasFallback: false,
  },
  secondPassResult: { remainingIssues: 0, introducedIssues: 0, confidence: 100 },
}

const legInput = (platform: PlatformKey): HumanizeInput => ({ text: 'draft', platform })
const legResult = (content: string): HumanizeResultV2 => ({
  content,
  auditReport,
  tokensUsed: 1,
  model: 'test-model',
})

describe('runPlatformCompare', () => {
  it('keeps legs independent: one failure does not block the others', async () => {
    const inputs = [legInput('twitter'), legInput('weibo'), legInput('zhihu')]
    const report = vi.fn()
    const rewrite = vi.fn(async (input: HumanizeInput) => {
      if (input.platform === 'weibo') throw new Error('厂商限流')
      return legResult(`${input.platform} 版本`)
    })

    await runPlatformCompare(inputs, rewrite, report)

    expect(report.mock.calls.map(([input, outcome]) => [input.platform, outcome.status])).toEqual([
      ['twitter', 'done'],
      ['weibo', 'failed'],
      ['zhihu', 'done'],
    ])
    expect(report.mock.calls[1][1]).toMatchObject({ error: '厂商限流' })
  })

  it('rewrites each leg with its own platform input', async () => {
    const inputs = [legInput('twitter'), legInput('xiaohongshu')]
    const rewrite = vi.fn(async (input: HumanizeInput) => legResult(input.platform))

    await runPlatformCompare(inputs, rewrite, vi.fn())

    expect(rewrite.mock.calls.map(([input]) => input.platform)).toEqual(['twitter', 'xiaohongshu'])
  })

  it('classifies a user cancel as cancelled rather than failed', async () => {
    const rewrite = vi.fn(async () => {
      throw new DOMException('请求已取消', 'AbortError')
    })
    const report = vi.fn()

    await runPlatformCompare([legInput('twitter'), legInput('weibo')], rewrite, report)

    expect(report.mock.calls.map(([, outcome]) => outcome.status)).toEqual(['cancelled', 'cancelled'])
  })
})

describe('多平台对比选件状态', () => {
  afterEach(() => {
    useInputStore.getState().reset()
  })

  it('toggles extra platforms on and off', () => {
    const store = useInputStore.getState()

    store.toggleComparePlatform('weibo')
    store.toggleComparePlatform('zhihu')
    expect(useInputStore.getState().comparePlatforms).toEqual(['weibo', 'zhihu'])

    useInputStore.getState().toggleComparePlatform('weibo')
    expect(useInputStore.getState().comparePlatforms).toEqual(['zhihu'])
  })

  it('never lists the primary platform as an extra and caps the total', () => {
    const store = useInputStore.getState()
    expect(store.platform).toBe('twitter')

    // 主平台始终参与，不应重复出现在额外列表里
    store.toggleComparePlatform('twitter')
    expect(useInputStore.getState().comparePlatforms).toEqual([])

    for (const platform of ['weibo', 'zhihu', 'linkedin'] as const) {
      useInputStore.getState().toggleComparePlatform(platform)
    }
    expect(useInputStore.getState().comparePlatforms).toEqual(['weibo', 'zhihu', 'linkedin'])

    // 已达上限（含主平台共 MAX_COMPARE_PLATFORMS 个），再选无效
    useInputStore.getState().toggleComparePlatform('moments')
    expect(useInputStore.getState().comparePlatforms).toHaveLength(MAX_COMPARE_PLATFORMS - 1)
  })

  it('drops a platform from extras when it becomes the primary one', () => {
    useInputStore.getState().toggleComparePlatform('weibo')
    useInputStore.getState().toggleComparePlatform('zhihu')

    useInputStore.getState().setPlatform('weibo')

    expect(useInputStore.getState().platform).toBe('weibo')
    expect(useInputStore.getState().comparePlatforms).toEqual(['zhihu'])
  })
})
