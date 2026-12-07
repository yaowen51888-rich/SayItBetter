import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HumanizeInput, HumanizeResultV2, TaskRecord } from '../../src/shared/types'

const taskStore = vi.hoisted(() => ({
  getActiveTask: vi.fn(),
  getLatestCompletedTask: vi.fn(),
  cleanupStaleTasks: vi.fn(),
  updateTask: vi.fn(),
}))

vi.mock('../../src/services/tasks', () => taskStore)

vi.mock('../../src/services/cache', () => ({
  getCache: vi.fn().mockResolvedValue(null),
  setCache: vi.fn().mockResolvedValue(undefined),
  DEFAULT_TTL_DAYS: 7,
}))

vi.mock('../../src/services/humanize/audit-report', () => ({
  generateAuditReport: vi.fn(() => ({
    issuesFound: [],
    rewriteSummary: 'ok',
    secondPassResult: { remainingIssues: 0, introducedIssues: 0, confidence: 100 },
  })),
}))

vi.mock('../../src/services/humanize/pattern-detector', () => ({
  detectPatterns: vi.fn(() => []),
}))

vi.mock('../../src/services/humanize/pipeline', () => ({
  shouldUseLightPipeline: vi.fn(() => true),
  createLightPipeline: vi.fn(() => ({
    run: vi.fn(async (ctx) => ({
      ...ctx,
      currentText: '处理完成',
      tokensUsed: 12,
    })),
  })),
  createDefaultPipeline: vi.fn(),
}))

const input: HumanizeInput = {
  text: '这是一段需要处理的文案',
  platform: 'twitter',
  tone: 'casual',
  model: 'test-model',
}

function createTask(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    taskId: 'task-1',
    input,
    status: 'running',
    currentStage: 'rewrite',
    stagesCompleted: ['detect'],
    result: null,
    error: null,
    startedAt: Date.now(),
    completedAt: null,
    ...overrides,
  }
}

describe('刷新任务恢复', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const ai = await import('../../src/services/ai')
    ai.cancelActiveRun()
  })

  it('刷新后保留 running 任务用于恢复，而不是直接取消', async () => {
    const runningTask = createTask()
    taskStore.cleanupStaleTasks.mockResolvedValue(undefined)
    taskStore.getActiveTask.mockResolvedValue(runningTask)
    taskStore.getLatestCompletedTask.mockResolvedValue(undefined)

    const { recoverFromRefresh } = await import('../../src/services/ai')
    const recovery = await recoverFromRefresh()

    expect(recovery).toEqual({ type: 'running', task: runningTask })
    expect(taskStore.updateTask).not.toHaveBeenCalled()
  })

  it('启动任务时注册可查询的全局运行引用', async () => {
    const { humanizeContent, getActiveRun } = await import('../../src/services/ai')

    const promise = humanizeContent(
      input,
      'api-key',
      'openai',
      'test-model',
      undefined,
      undefined,
      'task-1'
    )

    const activeRun = getActiveRun()
    expect(activeRun?.taskId).toBe('task-1')
    expect(activeRun?.promise).toBe(promise)

    const result: HumanizeResultV2 = await promise
    expect(result.content).toBe('处理完成')
    expect(getActiveRun()).toBeNull()
  })
})
