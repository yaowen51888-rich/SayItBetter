import { useState } from 'react'
import { useCompareStore } from '../stores/compareStore'
import { useResultStore } from '../stores/resultStore'
import { useInputStore } from '../stores/inputStore'
import { PLATFORMS } from '../shared/constants'
import type { CompareLeg, HumanizeResultV2 } from '../shared/types'

const STATUS_LABEL: Record<CompareLeg['status'], string> = {
  running: '生成中…',
  done: '完成',
  failed: '失败',
  cancelled: '已取消',
}

const STATUS_CLASS: Record<CompareLeg['status'], string> = {
  running: 'text-muted',
  done: 'text-success',
  failed: 'text-error',
  cancelled: 'text-muted',
}

function CompareColumn({ leg, sourceText }: { leg: CompareLeg; sourceText: string }) {
  const [copied, setCopied] = useState(false)
  const info = PLATFORMS[leg.platform]
  const result = leg.result

  // 选用：把这一路交给现有的结果面板，对比原文、去痕详情都能直接用
  const adopt = (adopted: HumanizeResultV2) => {
    useInputStore.getState().setPlatform(leg.platform)
    useResultStore.getState().setResult(adopted, sourceText)
    document.getElementById('result-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const copy = async () => {
    await navigator.clipboard.writeText(result?.content ?? '')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // moments 的上限是 Infinity，不展示上限
  const limit = info.maxLength
  const overLimit = Number.isFinite(limit) && (result?.content.length ?? 0) > limit

  return (
    <div className="flex flex-col bg-surface">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-hairline-soft">
        <span>{info.emoji}</span>
        <span className="text-sm font-semibold text-ink">{info.name}</span>
        <span className={`ml-auto text-xs ${STATUS_CLASS[leg.status]}`}>{STATUS_LABEL[leg.status]}</span>
      </div>

      <div className="flex-1 min-h-[160px] max-h-[360px] overflow-y-auto px-5 py-4 text-sm leading-[1.75] text-ink whitespace-pre-wrap">
        {leg.status === 'done' && result?.content}
        {leg.status === 'failed' && <span className="text-error">{leg.error}</span>}
        {leg.status === 'cancelled' && (
          <span className="text-muted">已取消。重新运行时，已完成的部分会直接命中缓存。</span>
        )}
      </div>

      {leg.status === 'done' && result && (
        <div className="px-5 py-3 border-t border-hairline-soft bg-canvas/35 space-y-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="stat" title="基于本工具规则库的检测结果，非第三方 AI 检测器结果">
              <span className="stat-label">清洁度</span>
              <span className="stat-value">{result.auditReport?.secondPassResult.confidence ?? '-'}%</span>
            </span>
            <span className="stat">
              <span className="stat-label">字数</span>
              <span className={`stat-value ${overLimit ? 'text-error' : ''}`}>
                {result.content.length}
                {Number.isFinite(limit) && <span className="text-muted font-normal"> / {limit}</span>}
              </span>
            </span>
          </div>
          {result.auditReport?.fidelity.wasFallback && (
            <p className="text-xs text-warning">⚠ 未通过保真校验，结果已回退</p>
          )}
          {overLimit && (
            <p className="text-xs text-warning">⚠ 超出 {info.name} {limit} 字限制，发布前需删减</p>
          )}
          <div className="flex gap-2">
            <button onClick={copy} className="btn btn-ghost flex-1">
              {copied ? '已复制' : '复制'}
            </button>
            <button onClick={() => adopt(result)} className="btn btn-primary flex-1">
              选用
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * 多平台对比结果：每路一列，独立展示内容、清洁度、字数合规。
 * 运行中即挂载，所以它同时充当对比任务的进度展示
 */
export default function ComparePanel() {
  const { sourceText, legs, reset } = useCompareStore()
  if (legs.length === 0) return null

  const doneCount = legs.filter((leg) => leg.status === 'done').length

  return (
    <section className="bg-surface border border-hairline rounded-lg shadow-soft overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-hairline bg-canvas/35">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-title-lg text-ink font-medium">平台对比</h2>
          <span className="text-caption text-muted">{doneCount}/{legs.length} 已完成</span>
        </div>
        <button onClick={reset} className="btn btn-ghost">
          关闭
        </button>
      </div>
      <div className="compare-grid">
        {legs.map((leg) => (
          <CompareColumn key={leg.platform} leg={leg} sourceText={sourceText} />
        ))}
      </div>
    </section>
  )
}
