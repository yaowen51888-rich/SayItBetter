import { describe, expect, it } from 'vitest'
import { postProcess } from '../../src/services/humanize/post-processor'

describe('Post Processor', () => {
  it('skips structural sentence operations in light mode', () => {
    const text = '今天天气不错。我们出门走了走。'

    const result = postProcess(text, 'twitter', 'light')

    expect(result.text).toBe(text)
    expect(result.operations).toHaveLength(0)
  })

  it('still trims emoji in light mode when platform disallows emoji', () => {
    const text = 'Plain text 😀😃'

    const result = postProcess(text, 'linkedin', 'light')

    expect(result.text).toBe('Plain text ')
    expect(result.operations).toHaveLength(0)
  })

  it('merges adjacent short sentences on platforms with merge enabled', () => {
    const result = postProcess('今天很好。天气不错。', 'twitter', 'platform')

    expect(result.text).toBe('今天很好，天气不错。')
    expect(result.operations).toContainEqual(
      expect.objectContaining({ type: 'merge-sentences' })
    )
  })
})
