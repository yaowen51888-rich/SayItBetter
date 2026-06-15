import { useEffect, useState, useCallback, useRef } from 'react'
import { useHistoryStore } from '../stores/historyStore'
import { useAppStore } from '../stores/appStore'
import { PLATFORMS } from '../shared/constants'
import { marked } from 'marked'
import type { HistoryEntry } from '../shared/types'

export default function History() {
  const { entries, isLoading, loadHistory, removeEntry, clearHistory } = useHistoryStore()
  const { highlightEntryId, setHighlightEntryId } = useAppStore()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  // 高亮条目滚动定位
  useEffect(() => {
    if (!highlightEntryId) return
    const timer = setTimeout(() => {
      const el = document.getElementById(`history-${highlightEntryId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      // 3秒后清除高亮
      const clearTimer = setTimeout(() => setHighlightEntryId(null), 3000)
      return () => clearTimeout(clearTimer)
    }, 100)
    return () => clearTimeout(timer)
  }, [highlightEntryId, setHighlightEntryId])

  const copyMarkdown = useCallback(async (entry: HistoryEntry) => {
    const md = `## 原文\n\n${entry.input.text}\n\n---\n\n## 去除AI化结果\n\n${entry.output.content}\n\n---\n\n> 平台: ${PLATFORMS[entry.input.platform as keyof typeof PLATFORMS]?.name || entry.input.platform} | Tokens: ${entry.output.tokensUsed} | 可信度: ${entry.output.auditReport?.secondPassResult.confidence || '-'}%`
    try {
      await navigator.clipboard.writeText(md)
      setCopiedId(entry.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = md
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopiedId(entry.id)
      setTimeout(() => setCopiedId(null), 2000)
    }
  }, [])

  return (
    <div className="page-content">
      {/* 工具栏 */}
      {entries.length > 0 && (
        <div className="flex items-center justify-between mb-6">
          <span className="text-body-sm text-muted font-medium">
            共 {entries.length} 条记录
          </span>
          <button
            onClick={() => {
              if (confirm('确定要清除所有历史记录吗？')) {
                clearHistory()
              }
            }}
            className="px-4 py-2 text-body-sm text-error bg-surface-soft rounded-lg hover:bg-surface-card transition-colors font-medium"
          >
            清除全部
          </button>
        </div>
      )}

      {/* 内容区域 */}
      {isLoading ? (
        <div className="text-center text-muted py-16 text-body-md">加载中...</div>
      ) : entries.length === 0 ? (
        <div className="p-16 text-center text-muted border-2 border-dashed border-hairline rounded-xl bg-canvas">
          <p className="text-body-md">暂无历史记录</p>
          <p className="text-body-sm mt-2">处理过的内容会保存在这里</p>
        </div>
      ) : (
        <div className="space-y-6">
          {entries.map((entry) => (
            <HistoryCard
              key={entry.id}
              entry={entry}
              copied={copiedId === entry.id}
              highlighted={highlightEntryId === entry.id}
              onCopy={copyMarkdown}
              onRemove={removeEntry}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryCard({
  entry,
  copied,
  highlighted,
  onCopy,
  onRemove,
}: {
  entry: HistoryEntry
  copied: boolean
  highlighted: boolean
  onCopy: (entry: HistoryEntry) => void
  onRemove: (id: string) => void
}) {
  const html = marked.parse(entry.output.content, { async: false }) as string
  const platformInfo = PLATFORMS[entry.input.platform as keyof typeof PLATFORMS]
  const cardRef = useRef<HTMLDivElement>(null)

  return (
    <div
      id={`history-${entry.id}`}
      ref={cardRef}
      className={`bg-surface border rounded-lg shadow-soft overflow-hidden transition-all duration-500 ${
        highlighted
          ? 'border-accent shadow-[0_0_0_2px_rgba(176,96,48,0.2)]'
          : 'border-hairline hover:shadow-md'
      }`}
    >
      {/* 头部：平台 + 时间 + 操作 */}
      <div className="flex items-center justify-between px-8 py-3.5 border-b border-hairline bg-canvas/35">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-canvas rounded-sm border border-hairline">
            <span>{platformInfo?.emoji}</span>
            <span>{platformInfo?.name || entry.input.platform}</span>
          </span>
          <span className="text-xs text-muted">
            {new Date(entry.timestamp).toLocaleString()}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onCopy(entry)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm transition-colors ${
              copied
                ? 'bg-success/10 text-success'
                : 'bg-canvas border border-hairline hover:bg-surface-soft text-ink'
            }`}
          >
            {copied ? (
              <>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                已复制
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                复制 MD
              </>
            )}
          </button>
          <button
            onClick={() => onRemove(entry.id)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-error bg-error/5 rounded-lg hover:bg-error/10 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            删除
          </button>
        </div>
      </div>

      {/* Markdown 渲染结果 — 固定高度可滚动 */}
      <div
        className="px-8 py-4 overflow-y-auto max-h-96 prose prose-sm prose-neutral max-w-none prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {/* 底部统计 */}
      <div className="flex items-center gap-5 px-8 py-3 border-t border-hairline bg-surface-soft">
        <Stat label="可信度" value={entry.output.auditReport?.secondPassResult.confidence != null ? `${entry.output.auditReport.secondPassResult.confidence}%` : '-'} />
        <Stat label="Tokens" value={String(entry.output.tokensUsed)} />
        <Stat label="耗时" value={`${((entry.output.processingTime || 0) / 1000).toFixed(1)}s`} />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="text-xs text-muted">
      <span className="font-medium">{label}</span>
      <span className="ml-1 text-ink">{value}</span>
    </span>
  )
}
