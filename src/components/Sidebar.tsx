import { useAppStore } from '../stores/appStore'
import { useHistoryStore } from '../stores/historyStore'
import type { Page } from '../stores/appStore'

const navItems: { label: string; page: Page; icon: JSX.Element }[] = [
  {
    label: '去痕重写',
    page: 'home',
    icon: (
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    ),
  },
  {
    label: '历史记录',
    page: 'history',
    icon: (
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  {
    label: '设置',
    page: 'settings',
    icon: (
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
]

export default function Sidebar() {
  const { currentPage, setPage, setHighlightEntryId } = useAppStore()
  const { entries } = useHistoryStore()

  // 最近 5 条历史
  const recentEntries = entries.slice(0, 5)

  const handleNavClick = (page: Page) => {
    setPage(page)
    setHighlightEntryId(null)
    // 移动端关闭侧边栏
    document.getElementById('sidebar')?.classList.remove('open')
    document.getElementById('overlay')?.classList.remove('open')
  }

  const handleEntryClick = (entryId: string) => {
    setHighlightEntryId(entryId)
    setPage('history')
    document.getElementById('sidebar')?.classList.remove('open')
    document.getElementById('overlay')?.classList.remove('open')
  }

  return (
    <>
      <aside className="sidebar" id="sidebar">
        {/* Brand */}
        <a href="#" className="brand" onClick={(e) => { e.preventDefault(); handleNavClick('home') }}>
          <img className="brand-mark" src="/logo-mark.svg" alt="SayItBetter" />
          <span>SayItBetter</span>
        </a>

        {/* Workspace Nav */}
        <nav className="nav-section">
          <h2 className="nav-section-title">工作区</h2>
          <ul className="nav-list">
            {navItems.map((item) => (
              <li key={item.page}>
                <a
                  className={`nav-item ${currentPage === item.page ? 'active' : ''}`}
                  href="#"
                  onClick={(e) => { e.preventDefault(); handleNavClick(item.page) }}
                >
                  {item.icon}
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Recent History */}
        {recentEntries.length > 0 && (
          <nav className="nav-section">
            <h2 className="nav-section-title">最近</h2>
            <ul className="history-list">
              {recentEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="history-item"
                  onClick={() => handleEntryClick(entry.id)}
                >
                  <div className="history-title">
                    {entry.input.text.slice(0, 40)}…
                  </div>
                  <div className="history-meta">
                    {formatRelativeTime(entry.timestamp)}
                  </div>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Footer */}
        <div className="sidebar-footer">
          <span className="sidebar-version">v1.0.0</span>
          <a
            href="https://github.com/yaowen51888-rich/SayItBetter"
            target="_blank"
            rel="noopener noreferrer"
            className="sidebar-github"
            aria-label="GitHub"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </a>
        </div>
      </aside>

      {/* Mobile overlay */}
      <div className="overlay" id="overlay" onClick={() => {
        document.getElementById('sidebar')?.classList.remove('open')
        document.getElementById('overlay')?.classList.remove('open')
      }} />
    </>
  )
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now()
  const diff = now - timestamp
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  if (hours < 24) return `${hours} 小时前`
  if (days < 7) return `${days} 天前`
  return new Date(timestamp).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
}
