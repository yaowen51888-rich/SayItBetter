import SectionCard from './SectionCard'
import SettingRow from './SettingRow'
import { APP_VERSION } from '../../shared/constants'

export default function AboutSection() {
  const handleFeedback = () => {
    window.open('https://github.com/yaowen51888-rich/SayItBetter/issues', '_blank')
  }

  return (
    <SectionCard title="关于" icon="ℹ️">
      <SettingRow label="应用版本" description="SayItBetter 当前版本号">
        <span className="text-body-sm font-medium text-ink">v{APP_VERSION}</span>
      </SettingRow>

      <SettingRow
        label="反馈与建议"
        description="遇到问题或有新想法？欢迎反馈"
      >
        <button
          onClick={handleFeedback}
          className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium"
        >
          去反馈
        </button>
      </SettingRow>
    </SectionCard>
  )
}
