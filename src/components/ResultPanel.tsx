import { useState } from 'react'
import { useResultStore } from '../stores/resultStore'
import { useInputStore } from '../stores/inputStore'
import { PLATFORMS } from '../shared/constants'
import DiffView from './DiffView'

// 回退原因 → 用户可读文案。
// selfcheck-rejected-fidelity 仅表示自检修复被拒、保留当前结果，不属于内容回退，不在此列。
const FALLBACK_LABELS: Record<string, string> = {
  'validation-used-first-rewrite': '多轮改写未通过保真校验，已回退到首轮改写结果',
  'validation-used-original': '改写结果未通过保真校验，已回退到原文',
  'postprocess-used-original': '后处理后未通过保真校验，已回退到原文',
}

export default function ResultPanel() {
  const { result, originalText, showDiff, setShowDiff, setShowAuditReport } = useResultStore()
  const selectedPlatform = useInputStore((state) => state.platform)
  const [copied, setCopied] = useState(false)

  if (!result) return null

  const fidelity = result.auditReport?.fidelity
  const fallbackLabel =
    fidelity?.wasFallback && fidelity.fallbackReason
      ? FALLBACK_LABELS[fidelity.fallbackReason] ?? '校验未通过，结果已回退'
      : null

  // 平台取结果自带的；旧记录没有时才回退到当前选择器。切换下拉不应改变已有结果的字数合规判定
  const platformInfo = PLATFORMS[result.platform ?? selectedPlatform]
  const platformLimit = platformInfo?.maxLength
  // 平台字数合规：moments 为 Infinity，天然不触发
  const lengthOverflow =
    typeof platformLimit === 'number' && result.content.length > platformLimit

  const handleCopy = async () => {
    await navigator.clipboard.writeText(result.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section id="result-panel" className="bg-surface border border-hairline rounded-lg shadow-soft overflow-hidden">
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

      {/* Fallback warning */}
      {fallbackLabel && (
        <div className="flex items-center gap-2 px-6 py-3 bg-warning/5 border-b border-hairline text-body-sm text-warning">
          <span>⚠ {fallbackLabel}。可尝试降低改写强度或更换模型后重试。</span>
        </div>
      )}

      {/* Platform length compliance warning */}
      {lengthOverflow && (
        <div className="flex items-center gap-2 px-6 py-3 bg-warning/5 border-b border-hairline text-body-sm text-warning">
          <span>⚠ 当前 {result.content.length} 字，超出{platformInfo?.name} {platformLimit} 字限制，发布前需删减。</span>
        </div>
      )}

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
              <div
                className="stat"
                title="基于本工具规则库的检测结果，非第三方 AI 检测器结果"
              >
                <span className="stat-label">清洁度</span>
                <span className={`stat-value ${result.auditReport.secondPassResult.confidence >= 80 ? 'text-accent' : ''}`}>
                  {result.auditReport.secondPassResult.confidence}%
                </span>
              </div>
              <div className="stat">
                <span className="stat-label">剩余问题</span>
                <span className="stat-value">{result.auditReport.secondPassResult.remainingIssues}</span>
              </div>
              {result.candidatesGenerated && result.candidatesGenerated > 1 && (
                <div
                  className="stat"
                  title={`为择优并行生成了 ${result.candidatesGenerated} 个候选，tokens 已计入全部候选消耗`}
                >
                  <span className="stat-label">候选</span>
                  <span className="stat-value">×{result.candidatesGenerated}</span>
                </div>
              )}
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
      </div>
    </section>
  )
}
