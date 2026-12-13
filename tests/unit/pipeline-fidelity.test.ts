import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PatternDetection } from '../../src/shared/types'
import type { PipelineConfig, PipelineContext } from '../../src/services/humanize/pipeline'

const apiClient = vi.hoisted(() => ({
  callAIAPI: vi.fn(),
}))

const detector = vi.hoisted(() => ({
  detectPatterns: vi.fn(),
}))

// 只替换网络调用；isAbortError 等纯函数沿用真实实现
vi.mock('../../src/services/humanize/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/humanize/api-client')>()),
  callAIAPI: apiClient.callAIAPI,
}))
vi.mock('../../src/services/humanize/pattern-detector', () => detector)

import { createDefaultPipeline } from '../../src/services/humanize/pipeline'

function createConfig(): PipelineConfig {
  return {
    apiKey: 'test-key',
    provider: 'openai',
    model: 'test-model',
    globalDeadline: Date.now() + 25_000,
    maxIterations: 1,
    maxIssues: 8,
  }
}

function createContext(text: string, config: PipelineConfig): PipelineContext {
  return {
    input: {
      text,
      platform: 'linkedin',
      rewriteMode: 'light',
    },
    originalText: text,
    currentText: text,
    firstRewriteText: null,
    detections: [],
    tokensUsed: 0,
    iterations: 0,
    candidatesGenerated: 0,
    config,
  }
}

describe('Pipeline fidelity safeguards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    detector.detectPatterns.mockReturnValue([])
  })

  it('falls back to original text when light rewrite removes protected facts', async () => {
    const original = 'We shipped v2.3 on 2026-06-13 to 42 users.'
    apiClient.callAIAPI.mockResolvedValueOnce({
      text: 'We shipped the new version recently to 42 users.',
      tokensUsed: 12,
    })

    const config = createConfig()
    const result = await createDefaultPipeline(config).run(createContext(original, config))

    expect(result.currentText).toBe(original)
    expect(result.fallbackReason).toBe('validation-used-original')
  })

  it('rejects self-check fixes that remove protected facts', async () => {
    const original = 'We shipped v2.3 on 2026-06-13 to 42 users.'
    const faithfulRewrite = 'We shipped v2.3 on 2026-06-13 to 42 early users.'
    const lossySelfCheck = 'We shipped the new version recently to 42 early users.'
    const criticalDetections: PatternDetection[] = [
      {
        patternId: 'critical-1',
        category: 'style',
        severity: 'P0',
        matchedText: 'AI phrase one',
        position: [0, 13],
        suggestion: 'revise phrase one',
      },
      {
        patternId: 'critical-2',
        category: 'style',
        severity: 'P0',
        matchedText: 'AI phrase two',
        position: [14, 27],
        suggestion: 'revise phrase two',
      },
      {
        patternId: 'critical-3',
        category: 'style',
        severity: 'P0',
        matchedText: 'AI phrase three',
        position: [28, 43],
        suggestion: 'revise phrase three',
      },
    ]

    apiClient.callAIAPI
      .mockResolvedValueOnce({ text: faithfulRewrite, tokensUsed: 12 })
      .mockResolvedValueOnce({ text: lossySelfCheck, tokensUsed: 8 })
    detector.detectPatterns
      .mockReturnValueOnce([])
      .mockReturnValueOnce(criticalDetections)
      .mockReturnValueOnce(criticalDetections)

    const config = {
      ...createConfig(),
      globalDeadline: Date.now() + 29_000,
      maxIterations: 1,
    }
    const result = await createDefaultPipeline(config).run(createContext(original, config))

    expect(detector.detectPatterns).toHaveBeenCalledTimes(3)
    expect(apiClient.callAIAPI).toHaveBeenCalledTimes(2)
    expect(result.currentText).toBe(faithfulRewrite)
    expect(result.currentText).toContain('v2.3')
    expect(result.currentText).toContain('2026-06-13')
  })

  it('passes the previous chunk tail to chunked rewrites for coherence', async () => {
    // 两段各 900 字，总长 > 1500 触发分块路径，拆成 2 个 chunk
    const para1 = 'A'.repeat(900)
    const para2 = 'B'.repeat(900)
    const original = `${para1}\n\n${para2}`

    // 按 B-run 判别：prompt2 同时含 prevTail（A）与 chunk2（B），若按 A 判会误返回 para1
    apiClient.callAIAPI.mockImplementation(async (_provider, _model, _key, prompt) =>
      prompt.includes('B'.repeat(50))
        ? { text: para2, tokensUsed: 1 }
        : { text: para1, tokensUsed: 1 },
    )

    const config = createConfig()
    const result = await createDefaultPipeline(config).run(createContext(original, config))

    // 第二个 chunk 的 prompt 必须带上第一块原文的结尾（prevTail）
    expect(apiClient.callAIAPI).toHaveBeenCalledTimes(2)
    const secondChunkPrompt = apiClient.callAIAPI.mock.calls[1][3] as string
    expect(secondChunkPrompt).toContain('A'.repeat(100))
    expect(result.currentText).toBe(original)
  })

  it('falls back to the original chunk when one chunk rewrite fails', async () => {
    const para1 = 'A'.repeat(900)
    const para2 = 'B'.repeat(900)
    const original = `${para1}\n\n${para2}`

    apiClient.callAIAPI
      .mockResolvedValueOnce({ text: para1, tokensUsed: 1 })
      .mockRejectedValueOnce(new Error('chunk 2 API failure'))

    const config = createConfig()
    const result = await createDefaultPipeline(config).run(createContext(original, config))

    // 第二块失败不拖垮整体：回退该块原文，第一块保留改写
    expect(result.currentText).toBe(original)
  })
})

describe('Pipeline cancel propagation', () => {
  const abortError = () => new DOMException('请求已取消', 'AbortError')

  beforeEach(() => {
    vi.clearAllMocks()
    detector.detectPatterns.mockReturnValue([])
  })

  it('propagates a user cancel during best-of-N instead of reporting all candidates failed', async () => {
    // 截止时间充足时走 3 候选并行路径
    const config = { ...createConfig(), globalDeadline: Date.now() + 70_000 }
    apiClient.callAIAPI.mockRejectedValue(abortError())

    const promise = createDefaultPipeline(config).run(createContext('Original draft.', config))

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('propagates a user cancel during the self-check fix instead of swallowing it', async () => {
    // 三条 P0：扣 45 分，加上长度比奖励 5 分仍为 60 < 75，才会真正发起自检修复调用
    const criticalDetections: PatternDetection[] = [0, 1, 2].map((i) => ({
      patternId: `critical-${i}`,
      category: 'style' as const,
      severity: 'P0' as const,
      matchedText: `AI phrase ${i}`,
      position: [i * 14, i * 14 + 13] as [number, number],
      suggestion: `revise phrase ${i}`,
    }))
    const faithfulRewrite = 'We shipped v2.3 on 2026-06-13 to 42 early users.'

    apiClient.callAIAPI
      .mockResolvedValueOnce({ text: faithfulRewrite, tokensUsed: 12 })
      .mockRejectedValueOnce(abortError())
    detector.detectPatterns
      .mockReturnValueOnce([])
      .mockReturnValueOnce(criticalDetections)
      .mockReturnValueOnce(criticalDetections)

    const config = createConfig()
    const promise = createDefaultPipeline(config).run(
      createContext('We shipped v2.3 on 2026-06-13 to 42 users.', config),
    )

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })
})
