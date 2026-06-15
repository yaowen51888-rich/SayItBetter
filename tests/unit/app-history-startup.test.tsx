import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'

const historyStore = vi.hoisted(() => {
  const loadHistory = vi.fn().mockResolvedValue(undefined)
  return {
    loadHistory,
    useHistoryStore: vi.fn(() => ({
      entries: [],
      isLoading: false,
      loadHistory,
      addEntry: vi.fn(),
      removeEntry: vi.fn(),
      clearHistory: vi.fn(),
    })),
  }
})

const taskStore = vi.hoisted(() => ({
  clearRecoverableTasks: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../../src/stores/historyStore', () => ({
  useHistoryStore: historyStore.useHistoryStore,
}))

vi.mock('../../src/services/tasks', () => taskStore)

vi.mock('../../src/services/ai', () => ({
  recoverFromRefresh: vi.fn().mockResolvedValue({ type: 'none' }),
}))

describe('App 启动历史记录恢复', () => {
  afterEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
  })

  it('首次进入或刷新页面时加载历史记录，供侧边栏最近记录使用', async () => {
    const { default: App } = await import('../../src/App')
    const container = document.createElement('div')
    document.body.appendChild(container)

    await act(async () => {
      createRoot(container).render(<App />)
      await Promise.resolve()
    })

    expect(historyStore.loadHistory).toHaveBeenCalledTimes(1)
  })

  it('点击新任务后清理可恢复任务，刷新时不会回填上一次结果', async () => {
    const { default: App } = await import('../../src/App')
    const container = document.createElement('div')
    document.body.appendChild(container)

    await act(async () => {
      createRoot(container).render(<App />)
      await Promise.resolve()
    })

    await act(async () => {
      container.querySelector('.page-actions button')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true })
      )
      await Promise.resolve()
    })

    expect(taskStore.clearRecoverableTasks).toHaveBeenCalledTimes(1)
  })
})
