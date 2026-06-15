import { describe, it, expect } from 'vitest'
import {
  validateFidelity,
  getRewriteMode,
} from '../../src/services/humanize/fidelity-validator'

describe('Fidelity Validator', () => {
  it('defaults to light rewrite mode', () => {
    expect(getRewriteMode({ text: 'Draft text', platform: 'linkedin' })).toBe('light')
  })

  it('rejects light rewrites that remove protected facts', () => {
    const original = [
      'We launched v2.3 on 2026-06-13.',
      'Details are at https://example.com/report.',
    ].join('\n\n')
    const output = [
      'We launched the new version recently.',
      'Details are in the report.',
    ].join('\n\n')

    const result = validateFidelity(output, original, 'light')

    expect(result.valid).toBe(false)
    expect(result.missingFacts).toEqual(expect.arrayContaining(['v2.3', '2026-06-13', 'https://example.com/report']))
  })

  it('rejects light rewrites that change paragraph count', () => {
    const original = 'First paragraph.\n\nSecond paragraph.'
    const output = 'First paragraph. Second paragraph.'

    const result = validateFidelity(output, original, 'light')

    expect(result.valid).toBe(false)
    expect(result.paragraphCountValid).toBe(false)
  })

  it('allows deep rewrites to change paragraph count while preserving facts', () => {
    const original = 'First paragraph with 42 users.\n\nSecond paragraph.'
    const output = 'A rewritten single paragraph that still mentions 42 users.'

    const result = validateFidelity(output, original, 'deep')

    expect(result.valid).toBe(true)
    expect(result.paragraphCountValid).toBe(true)
  })

  it('rejects rewrites that remove obvious brand or product names', () => {
    const original = 'SayItBetter 在上海发布了 ProPlan。'
    const output = '这个产品在上海发布了。'

    const result = validateFidelity(output, original, 'light')

    expect(result.valid).toBe(false)
    expect(result.missingFacts).toEqual(expect.arrayContaining(['SayItBetter', 'ProPlan']))
  })
})
