import { describe, it, expect } from 'vitest'
import { buildFeedbackRecord } from '../../src/services/feedback'

describe('FeedbackRecord builder', () => {
  it('populates stat vectors + carries meta, stores no raw text', () => {
    const rec = buildFeedbackRecord({
      outcome: 'positive',
      originalText: '这是一段原始文案，用于测试反馈记录的构建过程。',
      rewrittenText: '这是改写后的文案，读起来更自然一些。',
      platform: 'linkedin',
      rewriteMode: 'light',
      model: 'test-model',
      confidence: 88,
      tokensUsed: 120,
    })

    expect(rec.outcome).toBe('positive')
    expect(rec.platform).toBe('linkedin')
    expect(rec.model).toBe('test-model')
    expect(rec.confidence).toBe(88)
    expect(rec.tokensUsed).toBe(120)
    expect(typeof rec.id).toBe('string')
    expect(rec.id.length).toBeGreaterThan(0)
    // 向量字段为有限数值
    expect(Number.isFinite(rec.stats.original.burstiness)).toBe(true)
    expect(Number.isFinite(rec.stats.rewritten.lexicalDiversity)).toBe(true)
    // 隐私约束：记录中不存原文
    expect((rec as unknown as Record<string, unknown>).originalText).toBeUndefined()
    expect((rec as unknown as Record<string, unknown>).rewrittenText).toBeUndefined()
  })

  it('counts a P0 when rewritten text still has an AI disclaimer', () => {
    const rec = buildFeedbackRecord({
      outcome: 'negative',
      originalText: 'Some original text here.',
      rewrittenText: 'As an AI assistant, I can help you with that task today.',
      platform: 'linkedin',
      rewriteMode: 'deep',
      model: 'm',
      confidence: null,
      tokensUsed: 0,
    })
    expect(rec.detections.p0).toBeGreaterThanOrEqual(1)
  })
})
