import { useInputStore } from '../stores/inputStore'
import { PLATFORMS } from '../shared/constants'

export default function PlatformSelector() {
  const { platform, setPlatform } = useInputStore()

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-caption-uppercase text-muted">目标平台</label>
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
