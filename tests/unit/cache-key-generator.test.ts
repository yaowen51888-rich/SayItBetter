import { describe, it, expect } from 'vitest'
import { generateCacheKey } from '../../src/services/cache/key-generator'

describe('Cache Key Generator', () => {
  it('uses rewrite mode as part of the cache key', () => {
    const baseInput = {
      text: 'Same draft',
      platform: 'linkedin' as const,
      tone: 'professional',
    }

    const lightKey = generateCacheKey({ ...baseInput, rewriteMode: 'light' })
    const deepKey = generateCacheKey({ ...baseInput, rewriteMode: 'deep' })

    expect(lightKey).not.toBe(deepKey)
  })

  it('includes provider in the cache key (same model name, different providers)', () => {
    const input = {
      text: 'Same draft',
      platform: 'linkedin' as const,
      tone: 'professional',
      model: 'gpt-4o',
    }

    const openaiKey = generateCacheKey(input, 'openai')
    const customKey = generateCacheKey(input, 'custom')

    expect(openaiKey).not.toBe(customKey)
  })

  it('includes custom endpoint in the cache key (same provider, different endpoints)', () => {
    const input = {
      text: 'Same draft',
      platform: 'linkedin' as const,
      tone: 'professional',
      model: 'gpt-4o',
    }

    const keyA = generateCacheKey(input, 'custom', 'https://relay-a.example.com/v1/chat/completions')
    const keyB = generateCacheKey(input, 'custom', 'https://relay-b.example.com/v1/chat/completions')

    expect(keyA).not.toBe(keyB)
  })

  it('includes author style in the cache key so toggling the feature regenerates', () => {
    const baseInput = {
      text: 'Same draft',
      platform: 'linkedin' as const,
    }

    const styledKey = generateCacheKey({ ...baseInput, authorStyle: '- 句子节奏：句子偏短' })

    expect(styledKey).not.toBe(generateCacheKey(baseInput))
  })
})
