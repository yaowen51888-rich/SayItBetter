import { useState, useMemo, useEffect } from 'react'
import { useInputStore } from '../stores/inputStore'
import { marked } from 'marked'
import { hasMarkdown } from '../services/humanize/markdown-stripper'

// 20000 覆盖公众号（20000）与知乎（10000）长文场景；超 1500 字自动走分块改写管线
const MAX_CHARS = 20000

const editorBoxClass =
  'w-full min-h-[220px] p-5 border border-hairline rounded-md bg-canvas text-ink text-body-md leading-[1.75] outline-none transition-colors focus:border-accent/60 focus:shadow-[0_0_0_4px_rgba(176,96,48,0.08)] placeholder:text-muted-soft'

type ViewMode = 'edit' | 'preview'

export default function TextInput() {
  const { text, setText } = useInputStore()
  const [mode, setMode] = useState<ViewMode>('edit')

  // 清空内容后自动回到编辑模式，确保"新任务"能真正从头开始
  useEffect(() => {
    if (!text) {
      setMode('edit')
    }
  }, [text])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    if (value.length <= MAX_CHARS) {
      setText(value)
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text')
    if (hasMarkdown(pasted)) {
      setTimeout(() => setMode('preview'), 0)
    }
  }

  const previewHtml = useMemo(() => {
    if (!text) return ''
    return marked.parse(text, { async: false }) as string
  }, [text])

  return (
    <div className="w-full">
      {/* 模式切换 */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="inline-flex gap-1">
          <button
            onClick={() => setMode('edit')}
            className={`px-4 py-2 rounded-sm text-body-sm transition-colors ${
              mode === 'edit'
                ? 'bg-canvas text-ink font-medium'
                : 'text-muted hover:text-ink'
            }`}
          >
            编辑
          </button>
          <button
            onClick={() => setMode('preview')}
            className={`px-4 py-2 rounded-sm text-body-sm transition-colors ${
              mode === 'preview'
                ? 'bg-canvas text-ink font-medium'
                : 'text-muted hover:text-ink'
            }`}
          >
            预览
          </button>
        </div>
        <span className="text-caption text-muted font-mono">
          {text.length} / {MAX_CHARS}
        </span>
      </div>

      {/* 编辑模式 */}
      {mode === 'edit' ? (
        <textarea
          value={text}
          onChange={handleChange}
          onPaste={handlePaste}
          placeholder="把需要优化的 AI 文案贴在这里…"
          className={`${editorBoxClass} resize-vertical`}
        />
      ) : (
        <div className={`${editorBoxClass} h-[320px] overflow-y-auto`}>
          {text ? (
            <div
              className="prose prose-sm prose-neutral max-w-none prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          ) : (
            <span className="text-muted-soft text-body-md">粘贴内容后可在此预览渲染效果</span>
          )}
        </div>
      )}
    </div>
  )
}
