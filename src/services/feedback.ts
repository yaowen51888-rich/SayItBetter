import {
  FeedbackRecord,
  FeedbackStatVector,
  FeedbackOutcome,
  RewriteMode,
  StatisticsReport,
} from '../shared/types'
import { PlatformKey } from '../shared/constants'
import { dbStorage, StoreName } from './cache/storage'
import { computeStatisticsReport } from './humanize/statistics-detector'
import { detectPatterns } from './humanize/pattern-detector'

export async function saveFeedback(record: FeedbackRecord): Promise<void> {
  await dbStorage.set(StoreName.FEEDBACK, record.id, record)
}

export async function getAllFeedback(): Promise<FeedbackRecord[]> {
  return dbStorage.getAll<FeedbackRecord>(StoreName.FEEDBACK)
}

export async function clearFeedback(): Promise<void> {
  await dbStorage.clear(StoreName.FEEDBACK)
}

function toVector(report: StatisticsReport): FeedbackStatVector {
  return {
    perplexity: report.perplexity.value,
    burstiness: report.burstiness.cv,
    lexicalDiversity: report.lexicalDiversity.ttr,
    sentenceStarterEntropy: report.sentenceStarterDiversity.entropy,
    structuralParticleDensity: report.structuralParticleDensity.density,
  }
}

function generateFeedbackId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export interface BuildFeedbackInput {
  outcome: FeedbackOutcome
  originalText: string
  rewrittenText: string
  platform: PlatformKey
  rewriteMode: RewriteMode
  model: string
  confidence: number | null
  tokensUsed: number
}

// 反馈时刻重算 stat-vector（确定性，无需改 result schema）
export function buildFeedbackRecord(input: BuildFeedbackInput): FeedbackRecord {
  const origStats = computeStatisticsReport(input.originalText, input.platform)
  const rewStats = computeStatisticsReport(input.rewrittenText, input.platform)
  const detections = detectPatterns(input.rewrittenText, input.platform)

  const counts = { p0: 0, p1: 0, p2: 0 }
  for (const d of detections) {
    if (d.severity === 'P0') counts.p0++
    else if (d.severity === 'P1') counts.p1++
    else if (d.severity === 'P2') counts.p2++
  }

  return {
    id: generateFeedbackId(),
    ts: Date.now(),
    outcome: input.outcome,
    platform: input.platform,
    rewriteMode: input.rewriteMode,
    model: input.model,
    confidence: input.confidence,
    tokensUsed: input.tokensUsed,
    stats: { original: toVector(origStats), rewritten: toVector(rewStats) },
    detections: counts,
  }
}
