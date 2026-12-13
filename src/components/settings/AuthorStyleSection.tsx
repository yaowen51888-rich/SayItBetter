import { useMemo } from 'react'
import SectionCard from './SectionCard'
import { useSettingsStore } from '../../stores/settingsStore'
import { extractAuthorStyleTraits, MIN_AUTHOR_SAMPLE_CHARS } from '../../services/humanize/author-style'

const MAX_SAMPLES_CHARS = 4000

const CJK_CHARS = /[一-鿿]/g

/**
 * 个人文风：粘贴本人写的样本，改写时按样本的表达习惯来写。
 * 特征提取完全在本地完成，样本原文不会发送给 AI
 */
export default function AuthorStyleSection() {
  const { authorSamples, setAuthorSamples } = useSettingsStore()
  const traits = useMemo(() => extractAuthorStyleTraits(authorSamples), [authorSamples])
  const cjkCount = (authorSamples.match(CJK_CHARS) ?? []).length
  const empty = authorSamples.trim() === ''
  const tooShort = !empty && cjkCount < MIN_AUTHOR_SAMPLE_CHARS

  let hint: React.ReactNode
  if (empty) {
    hint = <span className="text-caption text-muted">未设置时，所有账号改写出来都是同一种「通用自然」文风。</span>
  } else if (tooShort) {
    hint = (
      <span className="text-caption text-warning">
        样本偏短（当前 {cjkCount} 个汉字），至少需要 {MIN_AUTHOR_SAMPLE_CHARS} 个汉字才能提取特征。目前仅支持中文样本。
      </span>
    )
  } else if (traits.length === 0) {
    hint = <span className="text-caption text-muted">暂未识别到明显的文风特征。</span>
  } else {
    hint = (
      <>
        <span className="text-caption text-muted">识别到的文风特征（改写时会注入提示词）：</span>
        <ul className="mt-1.5 space-y-0.5 list-disc list-inside text-body-sm text-ink">
          {traits.map((trait) => (
            <li key={trait}>{trait}</li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <SectionCard title="个人文风" icon="✍️">
      <p className="text-caption text-muted mb-3">
        粘贴几段你平时自己写的文字（朋友圈、微博、小红书都行）。改写时会提取句式节奏、标点、口头禅、人称等特征，
        让结果更接近你本人的表达习惯。只提取统计特征，原文不会发送给 AI。
      </p>
      <textarea
        value={authorSamples}
        onChange={(e) => setAuthorSamples(e.target.value.slice(0, MAX_SAMPLES_CHARS))}
        placeholder="例如：上次发的朋友圈、一条微博、一篇小红书笔记……"
        aria-label="个人文风样本"
        className="w-full h-40 p-4 text-sm leading-[1.7] bg-surface-soft rounded-lg hover:bg-surface-card transition-colors focus:outline-none focus:ring-2 focus:ring-ink/20 focus:bg-surface-card text-ink placeholder:text-muted-soft resize-y"
      />
      <div className="mt-3">{hint}</div>
    </SectionCard>
  )
}
