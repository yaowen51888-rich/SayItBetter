import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import ResultPanel from '../../src/components/ResultPanel'
import { useInputStore } from '../../src/stores/inputStore'
import { useResultStore } from '../../src/stores/resultStore'
import type { HumanizeResultV2 } from '../../src/shared/types'

const result: HumanizeResultV2 = {
  content: '字'.repeat(300),
  tokensUsed: 10,
  model: 'test-model',
  auditReport: {
    issuesFound: [],
    rewriteSummary: '',
    fidelity: {
      rewriteMode: 'light',
      paragraphs: { original: 1, output: 1, changed: false },
      lengthRatio: 1,
      missingFacts: [],
      wasFallback: false,
    },
    secondPassResult: { remainingIssues: 0, introducedIssues: 0, confidence: 88 },
  },
}

describe('结果面板', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useInputStore.getState().reset()
    useResultStore.getState().reset()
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

  describe('平台字数合规', () => {
    it('按结果自带的平台判定，切换下拉不会改变已有结果的结论', async () => {
      // 300 字超出 Twitter 的 280 上限；当前选择器停在知乎（上限 10000）
      useInputStore.getState().setPlatform('zhihu')
      useResultStore.getState().setResult({ ...result, platform: 'twitter' }, '原文')

      const container = await render(<ResultPanel />)

      expect(container.textContent).toContain('超出Twitter/X 280 字限制')
    })

    it('旧结果没有记录平台时，回退到当前选择器', async () => {
      useInputStore.getState().setPlatform('twitter')
      useResultStore.getState().setResult(result, '原文')

      const container = await render(<ResultPanel />)
      expect(container.textContent).toContain('超出Twitter/X 280 字限制')
    })
  })
})
