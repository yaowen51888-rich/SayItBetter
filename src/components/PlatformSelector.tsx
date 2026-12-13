import { useInputStore } from '../stores/inputStore'
import { PLATFORMS } from '../shared/constants'

export default function PlatformSelector() {
  const { platform, setPlatform, compareOpen, setCompareOpen } = useInputStore()

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="text-caption-uppercase text-muted">目标平台</label>
        <button
          type="button"
          onClick={() => setCompareOpen(!compareOpen)}
          aria-expanded={compareOpen}
          className={`text-xs transition-colors ${compareOpen ? 'text-accent' : 'text-muted hover:text-ink'}`}
        >
          {compareOpen ? '收起对比' : '＋ 多平台对比'}
        </button>
      </div>
      <select
        value={platform}
        onChange={(e) => setPlatform(e.target.value as keyof typeof PLATFORMS)}
        className="custom-select h-[44px] px-3.5 border border-hairline rounded-sm bg-surface text-body-sm text-ink outline-none transition-colors focus:border-muted"
      >
        {Object.entries(PLATFORMS).map(([key, config]) => (
          <option key={key} value={key}>
            {config.emoji} {config.name}
          </option>
        ))}
      </select>
    </div>
  )
}
