interface DiffViewProps {
  original: string
  modified: string
}

/**
 * 简单的文本差异高亮组件
 * 基于句子级别的 LCS（最长公共子序列）算法
 */
export default function DiffView({ original, modified }: DiffViewProps) {
  const originalSentences = splitSentences(original)
  const modifiedSentences = splitSentences(modified)

  const { diff } = computeDiff(originalSentences, modifiedSentences)

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
      <div className="space-y-xs">
        <h4 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">原文</h4>
        <div className="text-sm leading-relaxed text-body whitespace-pre-wrap">
          {diff.map((item, i) =>
            item.type === 'removed' ? (
              <span key={i} className="bg-error/15 text-error line-through decoration-2">
                {item.text}
              </span>
            ) : item.type === 'unchanged' ? (
              <span key={i} className="text-muted-soft">{item.text}</span>
            ) : null
          )}
        </div>
      </div>

      <div className="space-y-xs">
        <h4 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">改写后</h4>
        <div className="text-sm leading-relaxed text-ink whitespace-pre-wrap">
          {diff.map((item, i) =>
            item.type === 'added' ? (
              <span key={i} className="bg-success/15 text-success font-medium">
                {item.text}
              </span>
            ) : item.type === 'unchanged' ? (
              <span key={i} className="text-muted-soft">{item.text}</span>
            ) : null
          )}
        </div>
      </div>
    </div>
  )
}

function splitSentences(text: string): string[] {
  // 按中文/英文句子分隔符分割
  const matches = text.match(/[^.。!！?？\n]+[.。!！?？\n]*/g)
  return matches || [text]
}

interface DiffItem {
  type: 'unchanged' | 'removed' | 'added'
  text: string
}

function computeDiff(original: string[], modified: string[]): { diff: DiffItem[] } {
  const diff: DiffItem[] = []
  let i = 0
  let j = 0

  while (i < original.length || j < modified.length) {
    if (i < original.length && j < modified.length && normalize(original[i]) === normalize(modified[j])) {
      diff.push({ type: 'unchanged', text: original[i] })
      i++
      j++
    } else if (i < original.length && (j >= modified.length || !modified.slice(j).some((m) => normalize(m) === normalize(original[i])))) {
      diff.push({ type: 'removed', text: original[i] })
      i++
    } else if (j < modified.length) {
      diff.push({ type: 'added', text: modified[j] })
      j++
    } else {
      break
    }
  }

  return { diff }
}

function normalize(s: string): string {
  return s.trim().replace(/\s+/g, ' ')
}
