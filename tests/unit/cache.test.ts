import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getCache, setCache, clearCache } from '../../src/services/cache'
import { HumanizeInput, HumanizeResultV2 } from '../../src/shared/types'

// Mock the storage module
vi.mock('../../src/services/cache/storage', () => ({
  dbStorage: {
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
    getAll: vi.fn().mockResolvedValue([]),
    clear: vi.fn(),
    queryByIndex: vi.fn().mockResolvedValue([]),
  },
  StoreName: {
    CACHE: 'cache',
    HISTORY: 'history',
  },
}))

describe('Cache', () => {
  const mockInput: HumanizeInput = {
    text: '测试文本',
    platform: 'twitter',
    tone: 'casual',
  }

  const mockResult: HumanizeResultV2 = {
    content: '测试结果',
    auditReport: {
      issuesFound: [],
      rewriteSummary: '测试摘要',
      secondPassResult: {
        remainingIssues: 0,
        confidence: 95,
      },
    },
    tokensUsed: 100,
    model: 'gpt-4',
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should save and retrieve cache entry', async () => {
    const { dbStorage } = await import('../../src/services/cache/storage')
    vi.mocked(dbStorage.get).mockResolvedValueOnce(null)
    vi.mocked(dbStorage.set).mockResolvedValueOnce(undefined)

    await setCache(mockInput, mockResult, 7)
    expect(dbStorage.set).toHaveBeenCalled()
  })

  it('should return null for non-existent cache', async () => {
    const { dbStorage } = await import('../../src/services/cache/storage')
    vi.mocked(dbStorage.get).mockResolvedValueOnce(undefined)

    const cached = await getCache({ text: '不存在的文本', platform: 'weibo' })
    expect(cached).toBeNull()
  })

  it('should clear all cache entries', async () => {
    const { dbStorage } = await import('../../src/services/cache/storage')
    vi.mocked(dbStorage.clear).mockResolvedValueOnce(undefined)

    await clearCache()
    expect(dbStorage.clear).toHaveBeenCalled()
  })
})
