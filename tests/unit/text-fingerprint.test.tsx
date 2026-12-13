import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import TextFingerprint from '../../src/components/TextFingerprint'
import { computeStatisticsReport } from '../../src/services/humanize/statistics-detector'

// 四句等长：句长变异为 0，是最典型的 AI 节奏
const UNIFORM = '这是一个句子的长度测试内容。'.repeat(4)
// 短句与长句交错
const VARIED =
  '短句。这一句刻意写得相当长，用来拉开和短句之间的差距，让整段文字读起来有起伏有节奏。又短。再来一个中等长度的句子收尾。'

describe('TextFingerprint', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
  })

  async function render(element: React.ReactElement) {
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root!.render(element)
    })
    return container
  }

  it('draws one bar per sentence and marks the AI signal only where it is triggered', async () => {
    const before = computeStatisticsReport(UNIFORM, 'zhihu')
    const after = computeStatisticsReport(VARIED, 'zhihu')
    expect(before.burstiness.isAISignal).toBe(true)
    expect(after.burstiness.isAISignal).toBe(false)

    const container = await render(
      <TextFingerprint originalText={UNIFORM} rewrittenText={VARIED} platform="zhihu" />,
    )

    const strips = container.querySelectorAll('[role="img"]')
    expect(strips).toHaveLength(2)
    expect(strips[0].children).toHaveLength(4)
    expect(strips[1].children).toHaveLength(4)

    const row = Array.from(container.querySelectorAll('tbody tr')).find((tr) =>
      tr.textContent?.includes('句长变异'),
    )
    const cells = row!.querySelectorAll('td')
    expect(cells[1].textContent).toContain(before.burstiness.cv.toFixed(2))
    expect(cells[2].textContent).toContain(after.burstiness.cv.toFixed(2))
    expect(cells[1].querySelector('[data-ai-signal]')).not.toBeNull()
    expect(cells[2].querySelector('[data-ai-signal]')).toBeNull()
  })

  it('buckets long texts so every bar stays visible', async () => {
    const container = await render(
      <TextFingerprint originalText={'字。'.repeat(200)} rewrittenText={VARIED} platform="zhihu" />,
    )

    const firstStrip = container.querySelector('[role="img"]')!
    expect(firstStrip.children).toHaveLength(80)
    expect(firstStrip.getAttribute('aria-label')).toContain('共 200 句')
  })

  it('shows an unmeasured mark instead of a fake zero when a metric does not apply', async () => {
    // 检测器对短中文文本（不足 200 个汉字）不测算词熵，只返回占位的 0
    const container = await render(
      <TextFingerprint originalText={UNIFORM} rewrittenText={VARIED} platform="zhihu" />,
    )

    const row = Array.from(container.querySelectorAll('tbody tr')).find((tr) =>
      tr.textContent?.includes('用词熵值'),
    )!
    const cells = row.querySelectorAll('td')
    expect(cells[1].textContent).toContain('未测')
    expect(cells[2].textContent).toContain('未测')
    expect(row.textContent).not.toContain('0.00')
    expect(row.querySelector('[data-ai-signal]')).toBeNull()
  })

  it('skips the comparison for texts too short to be meaningful', async () => {
    const container = await render(
      <TextFingerprint originalText="太短的原文。" rewrittenText="同样很短的结果。" />,
    )

    expect(container.textContent).toContain('文本不足 50 字')
    expect(container.querySelector('table')).toBeNull()
  })
})
