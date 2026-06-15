import { useInputStore } from '../stores/inputStore'
import { REWRITE_MODE_OPTIONS } from '../shared/constants'
import { RewriteMode } from '../shared/types'

export default function RewriteModeSelector() {
  const { rewriteMode, setRewriteMode } = useInputStore()

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-caption-uppercase text-muted">改写强度</label>
      <select
        value={rewriteMode}
        onChange={(e) => setRewriteMode(e.target.value as RewriteMode)}
        className="custom-select h-[44px] px-3.5 border border-hairline rounded-sm bg-surface text-body-sm text-ink outline-none transition-colors focus:border-muted"
      >
        {REWRITE_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
