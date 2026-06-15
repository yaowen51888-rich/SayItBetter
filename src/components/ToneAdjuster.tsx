import { useInputStore } from '../stores/inputStore'
import { TONE_PRESETS } from '../shared/constants'

export default function ToneAdjuster() {
  const { tone, setTone } = useInputStore()

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-caption-uppercase text-muted">语气微调</label>
      <select
        value={tone}
        onChange={(e) => setTone(e.target.value)}
        className="custom-select h-[44px] px-3.5 border border-hairline rounded-sm bg-surface text-body-sm text-ink outline-none transition-colors focus:border-muted"
      >
        <option value="">不调整</option>
        {TONE_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name}
          </option>
        ))}
      </select>
    </div>
  )
}
