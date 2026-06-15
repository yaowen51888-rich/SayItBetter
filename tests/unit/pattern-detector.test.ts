import { describe, it, expect } from 'vitest'
import { detectPatterns } from '../../src/services/humanize/pattern-detector'

describe('Pattern Detector', () => {
  it('should detect chatbot disclaimer (P0)', () => {
    const text = 'As an AI language model, I can help you with that.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'chatbot-disclaimer')).toBe(true)
    expect(detections.find((d) => d.patternId === 'chatbot-disclaimer')?.severity).toBe('P0')
  })

  it('should detect vague attribution (P0)', () => {
    const text = 'Experts believe that this approach is effective.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'vague-attribution')).toBe(true)
  })

  it('should detect exaggerated significance (P0)', () => {
    const text = 'This is a game-changer and a watershed moment for the industry.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'exaggerated-significance')).toBe(true)
  })

  it('should detect template opening (P1)', () => {
    const text = "Certainly! Let's dive into this topic."
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'template-opening')).toBe(true)
  })

  it('should detect Tier 1 vocabulary (P1)', () => {
    const text = 'We should leverage this tool to optimize our results.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'tier1-vocabulary')).toBe(true)
  })

  it('should detect generic conclusion (P2)', () => {
    const text = 'In conclusion, this is a great solution.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'generic-conclusion')).toBe(true)
  })

  it('should detect transitional stacking (P2)', () => {
    const text = 'Moreover, furthermore, we need to consider additional factors.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'transitional-stacking')).toBe(true)
  })

  it('should detect dash overuse', () => {
    const text = 'This is a test--with many--dashes--everywhere--in--the--text.'
    const detections = detectPatterns(text)
    expect(detections.some((d) => d.patternId === 'dash-overuse')).toBe(true)
  })

  it('should return empty array for clean text', () => {
    const text = '今天天气不错，我去公园散步。'
    const detections = detectPatterns(text)
    expect(detections.length).toBe(0)
  })

  it('should count patterns by severity', () => {
    const text = "As an AI language model, let's dive into this. Experts believe this is a game-changer."
    const detections = detectPatterns(text)
    const counts = { P0: 0, P1: 0, P2: 0 }
    for (const d of detections) {
      counts[d.severity]++
    }
    expect(counts.P0).toBeGreaterThanOrEqual(2)
    expect(counts.P1).toBeGreaterThanOrEqual(1)
  })
})
