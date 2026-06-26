import { describe, it, expect } from 'vitest'
import { replaceVocabulary } from '../../src/services/humanize/vocabulary-replacer'

describe('Vocabulary Replacer', () => {
  it('should replace Tier 1 words', () => {
    const text = 'We need to leverage this tool and commence the project.'
    const result = replaceVocabulary(text)
    expect(result.text).toContain('use')
    expect(result.text).toContain('start')
    expect(result.replacements.filter((r) => r.tier === 1).length).toBeGreaterThanOrEqual(2)
  })

  it('should replace multiple Tier 1 words', () => {
    const text = 'We should leverage this opportunity to optimize our workflow and enhance productivity.'
    const result = replaceVocabulary(text)
    expect(result.text).toContain('use')
    expect(result.text).toContain('improve')
    expect(result.replacements.filter((r) => r.tier === 1).length).toBeGreaterThanOrEqual(3)
  })

  it('should not replace words in clean text', () => {
    const text = '今天天气不错，我去公园散步。'
    const result = replaceVocabulary(text)
    expect(result.replacements.length).toBe(0)
    expect(result.text).toBe(text)
  })

  it('should track replacement positions', () => {
    const text = 'Please leverage this tool.'
    const result = replaceVocabulary(text)
    expect(result.replacements.length).toBeGreaterThan(0)
    expect(result.replacements[0].position).toBeGreaterThanOrEqual(0)
  })

  it('should skip clustered Tier 2 replacements in light mode', () => {
    const text = 'A robust and seamless system is useful.'
    const result = replaceVocabulary(text, undefined, 'light')

    expect(result.text).toBe(text)
    expect(result.replacements.filter((r) => r.tier === 2)).toHaveLength(0)
  })

  it('should use light mode by default for clustered Tier 2 replacements', () => {
    const text = 'A robust and seamless system is useful.'
    const result = replaceVocabulary(text)

    expect(result.text).toBe(text)
    expect(result.replacements.filter((r) => r.tier === 2)).toHaveLength(0)
  })

  it('should allow clustered Tier 2 replacements in platform mode', () => {
    const text = 'A robust and seamless system is useful.'
    const result = replaceVocabulary(text, undefined, 'platform')

    expect(result.text).toContain('strong')
    expect(result.text).toContain('smooth')
    expect(result.replacements.filter((r) => r.tier === 2).length).toBeGreaterThanOrEqual(2)
  })

  it('should replace redundant Chinese verbs', () => {
    const text = '我们进行了深入的分析，取得了显著的成果。'
    const result = replaceVocabulary(text, undefined, 'platform')
    expect(result.replacements.some((r) => r.original.includes('进行了深入') || r.original.includes('取得了显著'))).toBe(true)
  })

  it('should replace AI connector words', () => {
    const text = '与此同时，我们需要努力。'
    const result = replaceVocabulary(text, undefined, 'platform')
    expect(result.text).toContain('同时，')
  })
})
