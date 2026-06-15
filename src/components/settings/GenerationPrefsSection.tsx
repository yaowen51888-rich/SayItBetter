import SectionCard from './SectionCard'
import SettingRow from './SettingRow'
import Toggle from './Toggle'
import { useSettingsStore } from '../../stores/settingsStore'
import { PLATFORMS, TONE_PRESETS } from '../../shared/constants'
import { RewriteMode } from '../../shared/types'

const REWRITE_MODE_OPTIONS: Array<{ value: RewriteMode; label: string }> = [
  { value: 'light', label: '轻度润色' },
  { value: 'platform', label: '平台适配' },
  { value: 'deep', label: '深度重写' },
]

export default function GenerationPrefsSection() {
  const {
    enableHumanize,
    humanizeModel,
    defaultTone,
    defaultPlatform,
    defaultRewriteMode,
    showTokenCount,
    autoSave,
    setEnableHumanize,
    setHumanizeModel,
    setDefaultTone,
    setDefaultPlatform,
    setDefaultRewriteMode,
    setShowTokenCount,
    setAutoSave,
  } = useSettingsStore()

  return (
    <SectionCard title="生成偏好" icon="⚙️">
      <SettingRow
        label="启用人性化处理"
        description="处理后的文稿会进一步去除 AI 写作痕迹"
      >
        <Toggle
          checked={enableHumanize}
          onChange={setEnableHumanize}
          ariaLabel="启用人性化处理"
        />
      </SettingRow>

      <SettingRow
        label="人性化模型"
        description="留空则使用当前 API 配置中的模型"
      >
        <input
          type="text"
          placeholder="例如 gpt-5.4-mini"
          value={humanizeModel}
          onChange={(e) => setHumanizeModel(e.target.value)}
          className="w-[180px] px-3 py-2 text-sm bg-surface-soft rounded-lg hover:bg-surface-card transition-colors focus:outline-none focus:ring-2 focus:ring-ink/20 focus:bg-surface-card text-ink placeholder:text-muted-soft"
        />
      </SettingRow>

      <SettingRow
        label="默认目标平台"
        description="打开应用时默认选中的平台"
      >
        <select
          value={defaultPlatform}
          onChange={(e) => setDefaultPlatform(e.target.value as typeof defaultPlatform)}
          className="custom-select w-[180px] h-[40px] px-3 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
        >
          {Object.entries(PLATFORMS).map(([key, value]) => (
            <option key={key} value={key}>
              {value.emoji} {value.name}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="默认语气"
        description="打开应用时默认选中的语气风格"
      >
        <select
          value={defaultTone}
          onChange={(e) => setDefaultTone(e.target.value)}
          className="custom-select w-[180px] h-[40px] px-3 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
        >
          <option value="">不预设</option>
          {TONE_PRESETS.map((tone) => (
            <option key={tone.id} value={tone.id}>
              {tone.name}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="默认改写强度"
        description="轻度润色优先保留原文结构；深度重写可能调整结构"
      >
        <select
          value={defaultRewriteMode}
          onChange={(e) => setDefaultRewriteMode(e.target.value as RewriteMode)}
          className="custom-select w-[180px] h-[40px] px-3 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
        >
          {REWRITE_MODE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="显示 Token 统计"
        description="在结果中展示估算的 token 使用量"
      >
        <Toggle
          checked={showTokenCount}
          onChange={setShowTokenCount}
          ariaLabel="显示 Token 统计"
        />
      </SettingRow>

      <SettingRow
        label="自动保存输入"
        description="刷新页面后保留输入框内容"
      >
        <Toggle
          checked={autoSave}
          onChange={setAutoSave}
          ariaLabel="自动保存输入"
        />
      </SettingRow>
    </SectionCard>
  )
}
