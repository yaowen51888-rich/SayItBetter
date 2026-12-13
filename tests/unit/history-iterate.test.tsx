import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { HistoryEntry } from '../../src/shared/types'
import { useInputStore } from '../../src/stores/inputStore'
import { useResultStore } from '../../src/stores/resultStore'
import { useCompareStore } from '../../src/stores/compareStore'
import { useAppStore } from '../../src/stores/appStore'

const taskStore = vi.hoisted(() => ({
  clearRecoverableTasks: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../../src/services/tasks', () => taskStore)

const historyStore = vi.hoisted(() => {
  const entry = {
    id: 'entry-1',
    timestamp: 1_700_000_000_000,
    input: {
      text: '这是当时的原文内容',
      platform: 'xiaohongshu',
      tone: 'casual',
      rewriteMode: 'platform',
    },
    output: {
      content: '这是当时的改写结果',
      tokensUsed: 10,
      model: 'test-model',
      auditReport: {
        issuesFound: [],
        rewriteSummary: 'ok',
        fidelity: {
          rewriteMode: 'platform',
          paragraphs: { original: 1, output: 1, changed: false },
          lengthRatio: 1,
          missingFacts: [],
          wasFallback: false,
        },
        secondPassResult: { remainingIssues: 0, introducedIssues: 0, confidence: 90 },
      },
    },
  } as unknown as HistoryEntry

  return {
    entry,
    useHistoryStore: vi.fn(() => ({
      entries: [entry],
      isLoading: false,
      loadHistory: vi.fn(),
      removeEntry: vi.fn(),
      clearHistory: vi.fn(),
    })),
  }
})

vi.mock('../../src/stores/historyStore', () => ({
  useHistoryStore: historyStore.useHistoryStore,
}))

function findButton(container: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent?.trim() === label,
  )
  if (!found) throw new Error(`未找到按钮：${label}`)
  return found
}

describe('历史记录迭代精修', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    vi.clearAllMocks()
    useInputStore.getState().reset()
    useResultStore.getState().reset()
    useCompareStore.getState().reset()
    useAppStore.setState({ isLoading: false, currentPage: 'history', highlightEntryId: null })
  })

  async function renderHistory() {
    const { default: History } = await import('../../src/pages/History')
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root!.render(<History />)
    })
    return container
  }

  async function click(element: HTMLElement) {
    await act(async () => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
  }

  it('「继续改写」把上一次的结果作为新原文回填，并带上当时的参数', async () => {
    const container = await renderHistory()

    await click(findButton(container, '继续改写'))

    const input = useInputStore.getState()
    expect(input.text).toBe('这是当时的改写结果')
    expect(input.platform).toBe('xiaohongshu')
    expect(input.tone).toBe('casual')
    expect(input.rewriteMode).toBe('platform')
    // 只回填不自动运行：是否再跑一轮由用户决定
    expect(useAppStore.getState().isLoading).toBe(false)
    expect(useAppStore.getState().currentPage).toBe('home')
  })

  it('「载入原文」回填的是原始输入，方便换参数重跑', async () => {
    const container = await renderHistory()

    await click(findButton(container, '载入原文'))

    expect(useInputStore.getState().text).toBe('这是当时的原文内容')
    expect(useInputStore.getState().platform).toBe('xiaohongshu')
    expect(useAppStore.getState().currentPage).toBe('home')
  })

  it('回填时清掉旧结果和可回填任务，避免刷新后把上一次的结果盖回来', async () => {
    useResultStore.getState().setResult(historyStore.entry.output, '残留的原文')

    const container = await renderHistory()
    await click(findButton(container, '继续改写'))

    expect(useResultStore.getState().result).toBeNull()
    expect(taskStore.clearRecoverableTasks).toHaveBeenCalledTimes(1)
  })

  it('有任务在运行时禁止回填', async () => {
    useAppStore.getState().setLoading(true)

    const container = await renderHistory()

    expect(findButton(container, '继续改写').disabled).toBe(true)
    expect(findButton(container, '载入原文').disabled).toBe(true)
  })
})
