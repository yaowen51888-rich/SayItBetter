import { useResultStore } from '../stores/resultStore'
import { useInputStore } from '../stores/inputStore'
import TextFingerprint from './TextFingerprint'

export default function AuditReportModal() {
  const { result, originalText, showAuditReport, setShowAuditReport } = useResultStore()
  const selectedPlatform = useInputStore((state) => state.platform)

  if (!showAuditReport || !result?.auditReport) return null

  const { auditReport } = result
  // 平台取结果自带的；旧记录没有时才回退到当前选择器，保证指标阈值与改写时一致
  const platform = result.platform ?? selectedPlatform

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm"
      onClick={() => setShowAuditReport(false)}
    >
      <div
        className="w-full max-w-2xl max-h-[80vh] overflow-y-auto bg-canvas rounded-xl border border-hairline"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-hairline-soft">
          <h2 className="text-title-md text-ink">去痕详情报告</h2>
          <button
            onClick={() => setShowAuditReport(false)}
            className="p-1 text-muted rounded-lg hover:bg-surface-card transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Summary */}
        <div className="p-6 space-y-4">
          <div className="p-4 rounded-lg bg-surface-soft">
            <p className="text-sm text-body">{auditReport.rewriteSummary}</p>
            <div className="flex gap-4 mt-2 text-sm">
              <span className="text-error">
                P0: {auditReport.issuesFound.filter((i) => i.severity === 'P0').length}
              </span>
              <span className="text-warning">
                P1: {auditReport.issuesFound.filter((i) => i.severity === 'P1').length}
              </span>
              <span className="text-brand-ochre">
                P2: {auditReport.issuesFound.filter((i) => i.severity === 'P2').length}
              </span>
            </div>
          </div>

          {/* 文本指纹：改写前后的统计特征对比 */}
          {originalText && (
            <TextFingerprint
              originalText={originalText}
              rewrittenText={result.content}
              platform={platform}
            />
          )}

          {/* Fidelity Audit */}
          {auditReport.fidelity && (
            <div className="p-4 rounded-lg bg-surface-soft border border-hairline-soft">
              <h3 className="mb-3 text-sm font-semibold text-ink">保真审计</h3>
              <div className="grid grid-cols-2 gap-3 text-sm text-body">
                <div>
                  <span className="text-muted">改写强度: </span>
                  <span>{auditReport.fidelity.rewriteMode}</span>
                </div>
                <div>
                  <span className="text-muted">长度比例: </span>
                  <span>{Math.round(auditReport.fidelity.lengthRatio * 100)}%</span>
                </div>
                <div>
                  <span className="text-muted">段落变化: </span>
                  <span className={auditReport.fidelity.paragraphs.changed ? 'text-warning' : 'text-success'}>
                    {auditReport.fidelity.paragraphs.original} → {auditReport.fidelity.paragraphs.output}
                  </span>
                </div>
                <div>
                  <span className="text-muted">回退状态: </span>
                  <span className={auditReport.fidelity.wasFallback ? 'text-warning' : 'text-success'}>
                    {auditReport.fidelity.wasFallback ? '已回退' : '未回退'}
                  </span>
                </div>
              </div>
              {auditReport.fidelity.fallbackReason && (
                <p className="mt-3 text-xs text-muted">
                  回退原因: {auditReport.fidelity.fallbackReason}
                </p>
              )}
              {auditReport.fidelity.missingFacts.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1 text-xs font-semibold text-warning">可能缺失的关键信息</p>
                  <div className="flex flex-wrap gap-1.5">
                    {auditReport.fidelity.missingFacts.map((fact) => (
                      <span key={fact} className="px-2 py-0.5 text-xs rounded bg-warning/10 text-warning">
                        {fact}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Issues List */}
          <div className="space-y-3">
            {auditReport.issuesFound.map((issue, index) => (
              <div
                key={index}
                className={`p-4 rounded-lg border ${
                  issue.severity === 'P0'
                    ? 'border-error/20 bg-error/5'
                    : issue.severity === 'P1'
                    ? 'border-warning/20 bg-warning/5'
                    : 'border-brand-ochre/20 bg-brand-ochre/5'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`px-2 py-0.5 text-xs font-bold rounded ${
                      issue.severity === 'P0'
                        ? 'bg-error/10 text-error'
                        : issue.severity === 'P1'
                        ? 'bg-warning/10 text-warning'
                        : 'bg-brand-ochre/10 text-brand-ochre'
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span className="text-xs text-muted">{issue.category}</span>
                  {issue.wasFixed && (
                    <span className="ml-auto px-2 py-0.5 text-xs text-success bg-success/10 rounded">
                      已修复
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink">
                  <span className="text-muted">原文: </span>
                  <span className="line-through">{issue.original}</span>
                </p>
                <p className="text-sm text-body">建议: {issue.suggestion}</p>
              </div>
            ))}
          </div>

          {/* Second Pass Result */}
          <div className="p-4 rounded-lg bg-brand-teal/5 border border-brand-teal/10">
            <h3 className="mb-2 text-sm font-semibold text-brand-teal">二遍审计结果</h3>
            <div className="flex justify-between text-sm text-body">
              <span>剩余问题: {auditReport.secondPassResult.remainingIssues}</span>
              <span className={(auditReport.secondPassResult.introducedIssues ?? 0) > 0 ? 'text-error' : undefined}>
                新引入: {auditReport.secondPassResult.introducedIssues ?? 0}
              </span>
              <span>去痕清洁度: {auditReport.secondPassResult.confidence}%</span>
            </div>
            <p className="mt-2 text-xs text-muted">
              清洁度与剩余问题均基于本工具规则库检测，非第三方 AI 检测器结果。
              「已修复」指该类模式在改写后不再出现，「新引入」指改写后出现了原文没有的模式类型，两者均按模式类型计数。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
