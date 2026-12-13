import { useInputStore } from '../stores/inputStore'
import { MAX_COMPARE_PLATFORMS, PLATFORMS } from '../shared/constants'
import type { PlatformKey } from '../shared/constants'

/**
 * 多平台对比选件行：在主平台之外勾选额外参与对比的平台
 * 主平台本身不在这里出现——它由「目标平台」下拉决定，且始终参与
 */
export default function ComparePicker() {
  const { platform, comparePlatforms, toggleComparePlatform } = useInputStore()
  const total = comparePlatforms.length + 1

  return (
    <div className="compare-picker">
      <span className="compare-picker-label">同时对比</span>
      <div className="compare-chips">
        {(Object.keys(PLATFORMS) as PlatformKey[])
          .filter((key) => key !== platform)
          .map((key) => {
            const selected = comparePlatforms.includes(key)
            const capped = !selected && total >= MAX_COMPARE_PLATFORMS
            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                disabled={capped}
                title={capped ? `最多同时对比 ${MAX_COMPARE_PLATFORMS} 个平台` : undefined}
                className={`compare-chip ${selected ? 'compare-chip-active' : ''}`}
                onClick={() => toggleComparePlatform(key)}
              >
                <span>{PLATFORMS[key].emoji}</span>
                {PLATFORMS[key].name}
              </button>
            )
          })}
      </div>
      <span className="compare-picker-hint">
        {comparePlatforms.length > 0
          ? `将并行生成 ${total} 个平台版本，token 消耗约为单平台的 ${total} 倍`
          : `勾选后一次生成多个平台版本并排对比，最多 ${MAX_COMPARE_PLATFORMS} 个`}
      </span>
    </div>
  )
}
