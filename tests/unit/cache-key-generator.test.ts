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
})
