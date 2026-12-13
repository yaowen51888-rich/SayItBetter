import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { AuditReport, HumanizeInput, HumanizeResultV2 } from '../../src/shared/types'
import { useInputStore } from '../../src/stores/inputStore'
import { useResultStore } from '../../src/stores/resultStore'
import { useCompareStore } from '../../src/stores/compareStore'
import { useAppStore } from '../../src/stores/appStore'
import { useSettingsStore } from '../../src/stores/settingsStore'

const mocks = vi.hoisted(() => ({
  humanizeContent: vi.fn(),
  cancelActiveRun: vi.fn(),
  saveTask: vi.fn().mockResolvedValue(undefined),
  updateTask: vi.fn().mockResolvedValue(undefined),
  addEntry: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../../src/services/ai', () => ({
  humanizeContent: mocks.humanizeContent,
  cancelActiveRun: mocks.cancelActiveRun,
}))
vi.mock('../../src/services/tasks', () => ({
  saveTask: mocks.saveTask,
  updateTask: mocks.updateTask,
}))
vi.mock('../../src/stores/historyStore', () => ({
  useHistoryStore: vi.fn(() => ({ entries: [], isLoading: false, addEntry: mocks.addEntry })),
}))

const auditReport: AuditReport = {
  issuesFound: [],
  rewriteSummary: '',
  fidelity: {
    rewriteMode: 'light',
    paragraphs: { original: 1, output: 1, changed: false },
    lengthRatio: 1,
    missingFacts: [],
    wasFallback: false,
  },
  secondPassResult: { remainingIssues: 0, introducedIssues: 0, confidence: 100 },
}

/** 模拟一次改写：按平台返回不同内容，第二个平台故意慢一点 */
function mockRewrite() {
  mocks.humanizeContent.mockImplementation(async (input: HumanizeInput) => {
    const result: HumanizeResultV2 = {
      content: `${input.platform} 版本`,
      auditReport,
      tokensUsed: 5,
      model: 'test-model',
      platform: input.platform,
    }
    return input.platform === 'xiaohongshu'
      ? new Promise((resolve) => setTimeout(() => resolve(result), 20))
      : result
  })
}

describe('首页运行流程：单平台与多平台对比', () => {
  let root: Root | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    useSettingsStore.setState({
      apiProfiles: [
        { id: 'p1', provider: 'openai', apiKey: 'secret-key', model: 'test-model', createdAt: 0 },
      ],
      activeProfileId: 'p1',
      defaultPlatform: 'twitter',
      defaultTone: '',
      defaultRewriteMode: 'light',
      authorSamples: '',
    })
    useInputStore.getState().setText('需要改写的原文')
    useAppStore.setState({ isLoading: false, error: null })
  })

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useInputStore.getState().reset()
    useResultStore.getState().reset()
    useCompareStore.getState().reset()
    useSettingsStore.getState().resetAllSettings()
  })

  async function renderHome() {
    const { default: Home } = await import('../../src/pages/Home')
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root!.render(<Home />)
    })
    return container
  }

  async function clickRun(container: HTMLElement) {
    await act(async () => {
      container.querySelector<HTMLButtonElement>('.btn-run')!.click()
    })
    // 等最慢的一路完成
    for (let i = 0; i < 10 && useAppStore.getState().isLoading; i++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }
  }

  it('只选主平台时按单平台任务运行，并写入任务表', async () => {
    mockRewrite()
    const container = await renderHome()
    expect(container.querySelector('.btn-run')!.textContent).toBe('让文案更自然')

    await clickRun(container)

    expect(mocks.humanizeContent).toHaveBeenCalledTimes(1)
    expect(mocks.humanizeContent.mock.calls[0][0].platform).toBe('twitter')
    expect(mocks.saveTask).toHaveBeenCalledTimes(1)
    expect(useResultStore.getState().result?.content).toBe('twitter 版本')
    expect(useCompareStore.getState().legs).toEqual([])
  })

  it('勾选额外平台时并行对比：每路各跑一次管线，结果进对比面板并入历史，不写任务表', async () => {
    mockRewrite()
    useInputStore.getState().toggleComparePlatform('xiaohongshu')
    const container = await renderHome()
    expect(container.querySelector('.btn-run')!.textContent).toBe('对比生成 2 个平台')

    await clickRun(container)

    expect(mocks.humanizeContent).toHaveBeenCalledTimes(2)
    const [twitterCall, xiaohongshuCall] = mocks.humanizeContent.mock.calls
    expect([twitterCall[0].platform, xiaohongshuCall[0].platform]).toEqual(['twitter', 'xiaohongshu'])
    // 两路用的是同一份 API 配置和同一个取消信号
    expect([twitterCall[1], twitterCall[2], twitterCall[3]]).toEqual(['secret-key', 'openai', 'test-model'])
    expect(twitterCall[5]).toBe(xiaohongshuCall[5])

    expect(useCompareStore.getState().legs.map((leg) => [leg.platform, leg.status])).toEqual([
      ['twitter', 'done'],
      ['xiaohongshu', 'done'],
    ])
    expect(mocks.addEntry).toHaveBeenCalledTimes(2)
    expect(mocks.addEntry.mock.calls.map(([entry]) => entry.input.platform)).toEqual([
      'twitter',
      'xiaohongshu',
    ])
    // 对比期间不展示单平台结果，也不把多路任务写进任务表
    expect(useResultStore.getState().result).toBeNull()
    expect(mocks.saveTask).not.toHaveBeenCalled()
    expect(container.querySelector('.compare-grid')!.children).toHaveLength(2)
    expect(container.textContent).toContain('2/2 已完成')
  })

  it('对比面板会替换上一次的对比结果，不会越积越多', async () => {
    mockRewrite()
    useInputStore.getState().toggleComparePlatform('xiaohongshu')
    const container = await renderHome()

    await clickRun(container)

    // 取消勾选额外平台后回到单平台运行
    await act(async () => {
      useInputStore.getState().toggleComparePlatform('xiaohongshu')
    })
    await clickRun(container)

    expect(mocks.humanizeContent).toHaveBeenCalledTimes(3)
    expect(useCompareStore.getState().legs).toEqual([])
    expect(container.querySelector('.compare-grid')).toBeNull()
    expect(useResultStore.getState().result?.content).toBe('twitter 版本')
  })
})
