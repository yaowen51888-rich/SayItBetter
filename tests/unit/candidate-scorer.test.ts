import { describe, it, expect } from 'vitest'
import { scoreCandidate } from '../../src/services/humanize/candidate-scorer'

describe('Candidate Scorer', () => {
  it('penalizes light rewrites that remove protected facts', () => {
    const original = 'We shipped v2.3 on 2026-06-13 for 42 users.'
    const faithful = 'We shipped v2.3 on 2026-06-13, and 42 users got it first.'
    const lossy = 'We shipped the new version recently, and early users got it first.'

    const faithfulScore = scoreCandidate(faithful, original, 'linkedin', 'light').score
    const lossyScore = scoreCandidate(lossy, original, 'linkedin', 'light').score

    expect(faithfulScore).toBeGreaterThan(lossyScore)
  })

  it('penalizes paragraph merging more in light mode than deep mode', () => {
    const original = 'First paragraph with 42 users.\n\nSecond paragraph.'
    const merged = 'First paragraph with 42 users. Second paragraph.'

    const lightScore = scoreCandidate(merged, original, 'linkedin', 'light').score
    const deepScore = scoreCandidate(merged, original, 'linkedin', 'deep').score

    expect(deepScore).toBeGreaterThan(lightScore)
  })
})
