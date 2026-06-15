import { useState, useRef, useEffect, type KeyboardEvent } from 'react'

interface ModelSelectProps {
  value: string
  options: string[]
  onChange: (v: string) => void
  placeholder?: string
  variant?: 'new' | 'edit'
}

/**
 * 可输入 + 下拉选择的模型选择器
 * 替代原生 datalist（浏览器下拉样式不可控），统一项目风格 + 键盘导航
 */
export default function ModelSelect({
  value,
  options,
  onChange,
  placeholder = '模型名称（可选或手填）',
  variant = 'new',
}: ModelSelectProps) {
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)

  // 输入前缀过滤；空输入显示全部（去重后）
  const query = value.trim().toLowerCase()
  const filtered = query
    ? options.filter((o) => o.toLowerCase().includes(query))
    : options

  // 点击组件外部关闭浮层
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const select = (v: string) => {
    onChange(v)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setHighlight((h) => Math.min(h + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter' && open && filtered[highlight]) {
      e.preventDefault()
      select(filtered[highlight])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const inputClass =
    variant === 'new'
      ? 'w-full px-4 py-2.5 text-sm bg-surface-soft rounded-lg hover:bg-surface-card transition-colors focus:outline-none focus:ring-2 focus:ring-ink/20 focus:bg-surface-card text-ink placeholder:text-muted-soft'
      : 'w-full px-4 py-2.5 text-sm bg-canvas border border-hairline rounded-sm hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink placeholder:text-muted-soft'

  return (
    <div ref={wrapRef} className="relative flex-1">
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setHighlight(0)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={inputClass}
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto bg-surface border border-hairline rounded-md shadow-lg">
          {filtered.map((m, i) => (
            <button
              type="button"
              key={m}
              onClick={() => select(m)}
              onMouseEnter={() => setHighlight(i)}
              className={`block w-full text-left px-3.5 py-2 text-sm transition-colors ${
                i === highlight ? 'bg-surface-card text-ink' : 'text-ink hover:bg-surface-soft'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
