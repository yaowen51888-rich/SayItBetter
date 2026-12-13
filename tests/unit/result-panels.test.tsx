import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import ResultPanel from '../../src/components/ResultPanel'
import ComparePanel from '../../src/components/ComparePanel'
import { useInputStore } from '../../src/stores/inputStore'
import { useResultStore } from '../../src/stores/resultStore'
import { useCompareStore } from '../../src/stores/compareStore'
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

describe('结果面板与对比面板', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useInputStore.getState().reset()
    useResultStore.getState().reset()
    useCompareStore.getState().reset()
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

  describe('多平台对比', () => {
    it('每路一列，运行中的一路显示进度而不是结果', async () => {
      useCompareStore.getState().start(['twitter', 'weibo'], '原文')
      useCompareStore.getState().apply('twitter', {
        status: 'done',
        result: { ...result, content: '推特版本', platform: 'twitter' },
      })
      useCompareStore.getState().apply('weibo', { status: 'running' })

      const container = await render(<ComparePanel />)

      expect(container.querySelectorAll('.compare-grid > div')).toHaveLength(2)
      expect(container.textContent).toContain('推特版本')
      expect(container.textContent).toContain('生成中…')
      expect(container.textContent).toContain('1/2 已完成')
    })

    it('单路失败不影响其他列，并展示失败原因', async () => {
      useCompareStore.getState().start(['twitter', 'weibo'], '原文')
      useCompareStore.getState().apply('twitter', { status: 'failed', error: '厂商限流' })
      useCompareStore.getState().apply('weibo', { status: 'done', result })

      const container = await render(<ComparePanel />)

      expect(container.textContent).toContain('厂商限流')
      expect(container.textContent).toContain('失败')
    })

    it('「选用」把该路结果和它的平台交给结果面板', async () => {
      useInputStore.getState().setPlatform('weibo')
      useCompareStore.getState().start(['twitter', 'weibo'], '原文')
      useCompareStore.getState().apply('twitter', {
        status: 'done',
        result: { ...result, content: '推特版本', platform: 'twitter' },
      })

      const container = await render(<ComparePanel />)
      const adopt = Array.from(container.querySelectorAll('button')).find(
        (button) => button.textContent?.trim() === '选用',
      )!

      await act(async () => {
        adopt.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })

      expect(useResultStore.getState().result?.content).toBe('推特版本')
      expect(useResultStore.getState().originalText).toBe('原文')
      expect(useInputStore.getState().platform).toBe('twitter')
    })
  })
})
