import SectionCard from './SectionCard'
import SettingRow from './SettingRow'
import Toggle from './Toggle'
import { useSettingsStore, Language } from '../../stores/settingsStore'

const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'zh-CN', label: '简体中文' },
]

export default function AppearanceSection() {
  const { language, sidebarCollapsed, setLanguage, setSidebarCollapsed } =
    useSettingsStore()

  return (
    <SectionCard title="外观与语言" icon="🎨">
      <SettingRow
        label="界面语言"
        description="当前仅支持简体中文"
      >
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
          className="custom-select w-[180px] h-[40px] px-3 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.value} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        label="默认收起侧边栏"
        description="小屏幕下进入应用时侧边栏默认收起"
      >
        <Toggle
          checked={sidebarCollapsed}
          onChange={setSidebarCollapsed}
          ariaLabel="默认收起侧边栏"
        />
      </SettingRow>
    </SectionCard>
  )
}
