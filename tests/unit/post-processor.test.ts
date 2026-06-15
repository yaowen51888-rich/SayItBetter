import { describe, expect, it } from 'vitest'
import { postProcess } from '../../src/services/humanize/post-processor'

describe('Post Processor', () => {
  it('should skip structural sentence operations in light mode', () => {
    const text = '涓€涓€涓€涓€锛屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屼簩浜屻€?'

    const result = postProcess(text, 'linkedin', 'light')

    expect(result.operations).toHaveLength(0)
  })

  it('should still trim emoji in light mode when platform disallows emoji', () => {
    const text = 'Plain text 😀😃'

    const result = postProcess(text, 'linkedin', 'light')

    expect(result.text).toBe('Plain text ')
    expect(result.operations).toHaveLength(0)
  })

  it('should use light mode by default', () => {
    const text = 'Plain text 😀😃'

    const result = postProcess(text, 'linkedin')

    expect(result.text).toBe('Plain text ')
    expect(result.operations).toHaveLength(0)
  })
})
