import { TaskRecord } from '../shared/types'
import { dbStorage, StoreName } from './cache/storage'

export async function saveTask(task: TaskRecord): Promise<void> {
  await dbStorage.set(StoreName.TASKS, task.taskId, task)
}

export async function getTask(taskId: string): Promise<TaskRecord | undefined> {
  return dbStorage.get<TaskRecord>(StoreName.TASKS, taskId)
}

export async function updateTask(taskId: string, partial: Partial<TaskRecord>): Promise<void> {
  const existing = await getTask(taskId)
  if (!existing) return

  const updated: TaskRecord = {
    ...existing,
    ...partial,
    // 状态变为终态时自动设置 completedAt
    ...(partial.status && partial.status !== 'running' && !existing.completedAt
      ? { completedAt: Date.now() }
      : {}),
  }

  await dbStorage.set(StoreName.TASKS, taskId, updated)
}

export async function getActiveTask(): Promise<TaskRecord | undefined> {
  const all = await dbStorage.queryByIndex<TaskRecord>(StoreName.TASKS, 'status')
  return all.find(t => t.status === 'running')
}

/**
 * 获取最近完成的任务（1小时内）
 */
export async function getLatestCompletedTask(): Promise<TaskRecord | undefined> {
  const all = await dbStorage.getAll<TaskRecord>(StoreName.TASKS)
  const oneHourAgo = Date.now() - 3600000
  const completed = all
    .filter(t => t.status === 'completed' && t.result && (t.completedAt ?? 0) > oneHourAgo)
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
  return completed[0]
}

export async function deleteTask(taskId: string): Promise<void> {
  await dbStorage.delete(StoreName.TASKS, taskId)
}

/**
 * 清理会在刷新后自动回填结果的终态任务。
 * 不删除历史记录，也不触碰仍在运行的任务。
 */
export async function clearRecoverableTasks(): Promise<void> {
  const all = await dbStorage.getAll<TaskRecord>(StoreName.TASKS)
  for (const task of all) {
    if (task.status !== 'running') {
      await deleteTask(task.taskId)
    }
  }
}

/**
 * 清理过期任务（completed/failed/cancelled 超过 1 小时）
 */
export async function cleanupStaleTasks(): Promise<void> {
  const all = await dbStorage.getAll<TaskRecord>(StoreName.TASKS)
  const oneHourAgo = Date.now() - 3600000
  for (const task of all) {
    if (task.status !== 'running' && task.completedAt && task.completedAt < oneHourAgo) {
      await deleteTask(task.taskId)
    }
  }
}
