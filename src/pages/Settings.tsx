import ApiProfileSection from '../components/settings/ApiProfileSection'
import GenerationPrefsSection from '../components/settings/GenerationPrefsSection'
import AuthorStyleSection from '../components/settings/AuthorStyleSection'
import AppearanceSection from '../components/settings/AppearanceSection'
import DataPrivacySection from '../components/settings/DataPrivacySection'
import AboutSection from '../components/settings/AboutSection'

export default function Settings() {
  return (
    <div className="page-content max-w-[980px] mx-auto">
      <div className="space-y-6">
        {/* 第一排：API 配置 */}
        <ApiProfileSection />

        {/* 第二排：生成偏好 + 外观与语言 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <GenerationPrefsSection />
          <AppearanceSection />
        </div>

        {/* 第三排：个人文风（需要贴长文本，独占一行） */}
        <AuthorStyleSection />

        {/* 第四排：数据与隐私 + 关于 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <DataPrivacySection />
          <AboutSection />
        </div>
      </div>
    </div>
  )
}
