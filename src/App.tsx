import { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar'
import Home from './pages/Home'
import Settings from './pages/Settings'
import History from './pages/History'
import { useAppStore } from './stores/appStore'
import { useSettingsStore } from './stores/settingsStore'
import { useInputStore } from './stores/inputStore'
import { useResultStore } from './stores/resultStore'
import { useHistoryStore } from './stores/historyStore'
import { useCompareStore } from './stores/compareStore'
import { recoverFromRefresh } from './services/ai'
import { clearRecoverableTasks } from './services/tasks'
import type { TaskRecord } from './shared/types'

export default function App() {
  const { currentPage } = useAppStore()
  const { sidebarCollapsed } = useSettingsStore()
  const { setText } = useInputStore()
  const { reset: resetResult } = useResultStore()
  const { loadHistory } = useHistoryStore()
  const [recoveredTask, setRecoveredTask] = useState<TaskRecord | null>(null)

  const handleNewTask = () => {
    setText('')
    resetResult()
    useCompareStore.getState().reset()
    setRecoveredTask(null)
    clearRecoverableTasks().catch(() => {})
  }

  // 启动时恢复刷新前的任务结果
  useEffect(() => {
    loadHistory()

    recoverFromRefresh().then((recovery) => {
      if (recovery.type === 'running' && recovery.task) {
        setRecoveredTask(recovery.task)
        return
      }
      if (recovery.type === 'completed' && recovery.result && recovery.task) {
        const { result, task } = recovery
        useResultStore.getState().setResult(result, task.input.text)
      }
    })
  }, [loadHistory])

  return (
    <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar />
      <main className="app-main">
        {/* Mobile menu button + sticky header */}
        <header className="page-header" id="pageHeader">
          <button
            className="mobile-menu-btn"
            aria-label="打开菜单"
            onClick={() => {
              document.getElementById('sidebar')?.classList.toggle('open')
              document.getElementById('overlay')?.classList.toggle('open')
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <h1 className="page-title">
            {currentPage === 'home' && '去痕重写'}
            {currentPage === 'history' && '历史记录'}
            {currentPage === 'settings' && '设置'}
          </h1>
          <div className="page-actions">
            {currentPage === 'home' && (
              <button
                className="btn btn-primary"
                onClick={handleNewTask}
              >
                新任务
              </button>
            )}
          </div>
        </header>

        {currentPage === 'home' && <Home recoveredTask={recoveredTask} />}
        {currentPage === 'settings' && <Settings />}
        {currentPage === 'history' && <History />}
      </main>
    </div>
  )
}
