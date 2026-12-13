import { useMemo } from 'react'
import {
  computeStatisticsReport,
  isPerplexityMeasured,
  MIN_TEXT_LENGTH,
} from '../services/humanize/statistics-detector'
import type { PlatformKey } from '../shared/constants'
import type { StatisticsReport } from '../shared/types'

/** 节奏条的高度（px） */
const STRIP_HEIGHT = 44
/** 节奏条最多绘制的柱数；句数更多时按顺序分组合并，保证每根柱子仍有可见宽度 */
const MAX_BARS = 80

interface MetricCell {
  value: number
  isAISignal: boolean
  /** false 表示该指标对这段文本不适用（例如短中文不测算词熵），表格里显示为「未测」 */
  measured: boolean
}

interface MetricRow {
  label: string
  read: (report: StatisticsReport, text: string) => MetricCell
  format: (value: number) => string
}

const fixed2 = (value: number) => value.toFixed(2)
const percent = (value: number) => `${(value * 100).toFixed(1)}%`

const METRIC_ROWS: MetricRow[] = [
  { label: '句长变异', read: (r) => ({ value: r.burstiness.cv, isAISignal: r.burstiness.isAISignal, measured: true }), format: fixed2 },
  { label: '句首多样性', read: (r) => ({ value: r.sentenceStarterDiversity.entropy, isAISignal: r.sentenceStarterDiversity.isAISignal, measured: true }), format: fixed2 },
  {
    label: '用词熵值',
    // 检测器对短中文文本不测算词熵并返回占位的 0，这里要原样表达成「未测」
    read: (r, text) => ({
      value: r.perplexity.value,
      isAISignal: isPerplexityMeasured(text) && r.perplexity.isAISignal,
      measured: isPerplexityMeasured(text),
    }),
    format: fixed2,
  },
  { label: '「的/地/得」密度', read: (r) => ({ value: r.structuralParticleDensity.density, isAISignal: r.structuralParticleDensity.isAISignal, measured: true }), format: percent },
  { label: '词汇多样性', read: (r) => ({ value: r.lexicalDiversity.ttr, isAISignal: r.lexicalDiversity.isAISignal, measured: true }), format: fixed2 },
]

/** 句数超过 MAX_BARS 时按顺序分组取均值，否则原样返回 */
function toBars(lengths: number[]): number[] {
  if (lengths.length <= MAX_BARS) return lengths
  const groupSize = lengths.length / MAX_BARS
  return Array.from({ length: MAX_BARS }, (_, i) => {
    const start = Math.floor(i * groupSize)
    const end = Math.max(start + 1, Math.floor((i + 1) * groupSize))
    return lengths.slice(start, end).reduce((sum, length) => sum + length, 0) / (end - start)
  })
}

function average(lengths: number[]): number {
  return lengths.length ? Math.round(lengths.reduce((sum, length) => sum + length, 0) / lengths.length) : 0
}

/**
 * 句长节奏条：每根柱子是一句话，高度对应句长。
 * AI 文本的柱子往往一样高，真人文本高低错落——这是最容易一眼看出的差别
 */
function RhythmStrip({ label, lengths, color }: { label: string; lengths: number[]; color: string }) {
  if (lengths.length < 2) {
    return (
      <div>
        <div className="flex justify-between text-xs text-muted mb-1">
          <span>{label}</span>
        </div>
        <div className="flex items-center text-xs text-muted-soft" style={{ height: STRIP_HEIGHT }}>
          句数过少，无法展示节奏
        </div>
      </div>
    )
  }

  const bars = toBars(lengths)
  const max = Math.max(...bars)

  return (
    <div>
      <div className="flex justify-between text-xs text-muted mb-1">
        <span>{label}</span>
        <span>
          {lengths.length} 句 · 平均 {average(lengths)} 字
          {lengths.length > MAX_BARS && ' · 分组合并显示'}
        </span>
      </div>
      <div
        className="flex items-end gap-px"
        style={{ height: STRIP_HEIGHT }}
        role="img"
        aria-label={`${label}：共 ${lengths.length} 句，平均每句 ${average(lengths)} 字`}
      >
        {bars.map((length, i) => (
          <span
            key={i}
            className="flex-1 min-w-[2px] rounded-[1px]"
            style={{ height: `${Math.max(8, (length / max) * 100)}%`, background: color }}
          />
        ))}
      </div>
    </div>
  )
}

function MetricValue({ cell, format }: { cell: MetricCell; format: (value: number) => string }) {
  if (!cell.measured) {
    return (
      <span className="font-mono font-semibold text-muted-soft" title="短中文文本的用词熵不稳定，不做统计">
        未测
      </span>
    )
  }
  return (
    <span className="font-mono font-semibold text-ink">
      {format(cell.value)}
      {cell.isAISignal && (
        <span
          data-ai-signal
          title="该文本在这项指标上触发了本工具的 AI 信号规则"
          className="inline-block w-1.5 h-1.5 ml-1.5 rounded-full bg-warning align-middle"
        />
      )}
    </span>
  )
}

interface TextFingerprintProps {
  originalText: string
  rewrittenText: string
  platform?: PlatformKey
}

/**
 * 改写前后的统计特征对比（句长节奏 + 各项指标）。
 * 渲染时由现有统计检测器实时计算，不依赖结果里额外保存的数据，所以历史记录同样可用
 */
export default function TextFingerprint({ originalText, rewrittenText, platform }: TextFingerprintProps) {
  const comparable = originalText.length >= MIN_TEXT_LENGTH && rewrittenText.length >= MIN_TEXT_LENGTH
  const reports = useMemo(
    () =>
      comparable
        ? {
            before: computeStatisticsReport(originalText, platform),
            after: computeStatisticsReport(rewrittenText, platform),
          }
        : null,
    [comparable, originalText, rewrittenText, platform],
  )

  return (
    <section className="p-4 rounded-lg bg-surface-soft border border-hairline-soft">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h3 className="text-sm font-semibold text-ink">文本指纹</h3>
        <span className="text-xs text-muted">改写前后的统计特征，基于本工具规则库</span>
      </div>

      {!reports ? (
        <p className="text-xs text-muted">文本不足 {MIN_TEXT_LENGTH} 字，不做统计特征对比。</p>
      ) : (
        <>
          <div className="space-y-3 mb-4">
            <RhythmStrip label="原文" lengths={reports.before.burstiness.sentenceLengths} color="#a09a90" />
            <RhythmStrip label="改写后" lengths={reports.after.burstiness.sentenceLengths} color="#b06030" />
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="text-left font-medium py-1">指标</th>
                <th className="text-right font-medium py-1">原文</th>
                <th className="text-right font-medium py-1">改写后</th>
              </tr>
            </thead>
            <tbody>
              {METRIC_ROWS.map((row) => {
                const before = row.read(reports.before, originalText)
                const after = row.read(reports.after, rewrittenText)
                return (
                  <tr key={row.label} className="border-t border-hairline-soft">
                    <td className="py-1.5 text-body">{row.label}</td>
                    <td className="py-1.5 text-right"><MetricValue cell={before} format={row.format} /></td>
                    <td className="py-1.5 text-right"><MetricValue cell={after} format={row.format} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">● 表示该文本在这项指标上触发了本工具的 AI 信号规则。</p>
        </>
      )}
    </section>
  )
}
