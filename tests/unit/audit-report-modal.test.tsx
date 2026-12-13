import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import AuditReportModal from '../../src/components/AuditReport'
import { useResultStore } from '../../src/stores/resultStore'
import { useInputStore } from '../../src/stores/inputStore'
import { HumanizeResultV2 } from '../../src/shared/types'

describe('AuditReportModal', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useResultStore.getState().reset()
    useInputStore.getState().reset()
  })

  it('shows fidelity audit details', async () => {
    const result: HumanizeResultV2 = {
      content: 'Humanized text',
      tokensUsed: 10,
      model: 'test-model',
      auditReport: {
        issuesFound: [],
        rewriteSummary: 'Checked 0 issues.',
        fidelity: {
          rewriteMode: 'light',
          paragraphs: {
            original: 2,
            output: 1,
            changed: true,
          },
          lengthRatio: 0.72,
          missingFacts: ['v2.3', 'https://example.com/report'],
          wasFallback: true,
          fallbackReason: 'postprocess-used-original',
        },
        secondPassResult: {
          remainingIssues: 0,
          confidence: 100,
        },
      },
    }

    useResultStore.getState().setResult(result, 'Original text')
    useResultStore.getState().setShowAuditReport(true)

    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root!.render(<AuditReportModal />)
    })

    expect(container.textContent).toContain('保真审计')
    expect(container.textContent).toContain('段落变化')
    expect(container.textContent).toContain('2 → 1')
    expect(container.textContent).toContain('v2.3')
    expect(container.textContent).toContain('已回退')
  })

  it('shows the before/after text fingerprint for results long enough to analyse', async () => {
    const result: HumanizeResultV2 = {
      content: '短句。这一句刻意写得相当长，用来拉开和短句之间的差距，让整段文字读起来有起伏有节奏。又短。再来一个中等长度的句子收尾。',
      tokensUsed: 10,
      model: 'test-model',
      auditReport: {
        issuesFound: [],
        rewriteSummary: 'Checked 0 issues.',
        secondPassResult: {
          remainingIssues: 0,
          confidence: 100,
        },
      },
    }

    useInputStore.getState().setPlatform('zhihu')
    useResultStore.getState().setResult(result, '这是一个句子的长度测试内容。'.repeat(4))
    useResultStore.getState().setShowAuditReport(true)

    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root!.render(<AuditReportModal />)
    })

    expect(container.textContent).toContain('文本指纹')
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(2)
  })
})
