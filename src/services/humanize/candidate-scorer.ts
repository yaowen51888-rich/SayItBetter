import { PatternDetection, RewriteMode } from '../../shared/types'
import { detectPatterns } from './pattern-detector'
import { validateFidelity } from './fidelity-validator'

export interface CandidateScore {
  score: number
  detections: PatternDetection[]
}

export function scoreCandidate(
  text: string,
  originalText: string,
  platform?: string,
  rewriteMode: RewriteMode = 'light',
): CandidateScore {
  const detections = detectPatterns(text, platform)
  const fidelity = validateFidelity(text, originalText, rewriteMode)
  let score = 100

  for (const detection of detections) {
    if (detection.patternId.startsWith('stat-')) {
      score -= 3
    } else if (detection.severity === 'P0') {
      score -= 15
    } else if (detection.severity === 'P1') {
      score -= 5
    } else {
      score -= 1
    }
  }

  if (!fidelity.paragraphCountValid) {
    score -= rewriteMode === 'light' ? 25 : 10
  }

  score -= fidelity.missingFacts.length * (rewriteMode === 'deep' ? 12 : 25)

  const targetMinRatio = rewriteMode === 'light' ? 0.85 : rewriteMode === 'platform' ? 0.7 : 0.5
  if (fidelity.lengthRatio < targetMinRatio) {
    score -= Math.round((targetMinRatio - fidelity.lengthRatio) * 100)
  } else if (fidelity.lengthRatio <= 1.15) {
    score += 5
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    detections,
  }
}
