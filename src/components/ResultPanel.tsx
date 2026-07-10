import { useState } from 'react'
import { useResultStore } from '../stores/resultStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useInputStore } from '../stores/inputStore'
import { buildFeedbackRecord, saveFeedback } from '../services/feedback'
import DiffView from './DiffView'

export default function ResultPanel() {
  const { result, originalText, showDiff, setShowDiff, setShowAuditReport, feedback, setFeedback } = useResultStore()
  const feedbackCollection = useSettingsStore((s) => s.feedbackCollection)
  const { platform, rewriteMode } = useInputStore()
  const [copied, setCopied] = useState(false)

  if (!result) return null

  const handleCopy = async () => {
    await navigator.clipboard.writeText(result.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleFeedback = (type: 'positive' | 'negative') => {
    const isRemoving = feedback === type
    setFeedback(isRemoving ? null : type)
    // opt-in 时落库统计向量（不含原文），失败不影响 UI；取消时不保存
    if (isRemoving || !feedbackCollection || !result) return
    const record = buildFeedbackRecord({
      outcome: type,
      originalText,
      rewrittenText: result.content,
      platform,
      rewriteMode,
      model: result.model,
      confidence: result.auditReport?.secondPassResult.confidence ?? null,
      tokensUsed: result.tokensUsed,
    })
    saveFeedback(record).catch(() => {})
  }

  return (
    <section className="bg-surface border border-hairline rounded-lg shadow-soft overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-hairline bg-canvas/35">
        <h2 className="font-display text-title-lg text-ink font-medium">去痕结果</h2>
        <div className="flex gap-2">
          {originalText && (
            <button
              onClick={() => setShowDiff(!showDiff)}
              className="btn btn-ghost"
            >
              {showDiff ? '收起对比' : '对比原文'}
            </button>
          )}
          <button
            onClick={() => setShowAuditReport(true)}
            className="btn btn-ghost"
          >
            去痕详情
          </button>
          <button
            onClick={handleCopy}
            className="btn btn-primary"
          >
            {copied ? '✓ 已复制' : '复制'}
          </button>
        </div>
      </div>

      {/* Content */}
      {showDiff && originalText ? (
        <div className="grid grid-cols-2 min-h-[320px]">
          <div className="p-6">
            <div className="col-label">
              <span className="dot dot-removed" /> 原文
            </div>
            <DiffView original={originalText} modified={result.content} />
          </div>
          <div className="p-6 border-l border-hairline">
            <div className="col-label">
              <span className="dot dot-added" /> 改写后
            </div>
            <div className="text-[15px] leading-[1.85] text-ink whitespace-pre-wrap">
              {result.content}
            </div>
          </div>
        </div>
      ) : (
        <div className="max-h-[400px] overflow-y-auto p-6">
          <div className="text-[15px] leading-[1.85] text-ink whitespace-pre-wrap">
            {result.content}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between px-6 py-4 border-t border-hairline bg-canvas/35">
        <div className="flex gap-6">
          {result.auditReport && (
            <>
              <div className="stat">
                <span className="stat-label">可信度</span>
                <span className={`stat-value ${result.auditReport.secondPassResult.confidence >= 80 ? 'text-accent' : ''}`}>
                  {result.auditReport.secondPassResult.confidence}%
                </span>
              </div>
              <div className="stat">
                <span className="stat-label">剩余问题</span>
                <span className="stat-value">{result.auditReport.secondPassResult.remainingIssues}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Tokens</span>
                <span className="stat-value">{result.tokensUsed.toLocaleString()}</span>
              </div>
              {result.cached && (
                <div className="stat">
                  <span className="stat-value text-success">缓存命中</span>
                </div>
              )}
            </>
          )}
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={() => handleFeedback('positive')}
            className={`icon-btn ${feedback === 'positive' ? 'border-success/40 text-success bg-success/5' : ''}`}
            aria-label="有用"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
            </svg>
          </button>
          <button
            onClick={() => handleFeedback('negative')}
            className={`icon-btn ${feedback === 'negative' ? 'border-error/40 text-error bg-error/5' : ''}`}
            aria-label="无用"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zM17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  )
}
