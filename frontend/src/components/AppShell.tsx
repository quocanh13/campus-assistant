import { useState, type ReactNode } from 'react'
import type { User } from '../api/types'
import { navForRole, type PageKey } from '../navigation'
import { useChatStore } from '../store/chatStore'
import { initials } from '../utils/format'
import { Icon } from './Icon'
import { SidebarConversations } from './SidebarConversations'
import { SidebarSupportConversations } from './SidebarSupportConversations'

interface AppShellProps {
  user: User
  page: PageKey
  onNavigate: (page: PageKey) => void
  onLogout: () => void
  children: ReactNode
}

export function AppShell({ user, page, onNavigate, onLogout, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const entries = navForRole(user.role)
  const navEntries = entries.filter((entry) => entry.key !== 'profile')
  const current = entries.find((entry) => entry.key === page)
  const activeConversation = useChatStore(
    (state) => state.conversations.find((item) => item.id === state.activeId) ?? null,
  )
  const isChat = page === 'chat'
  const pageEyebrow = user.role === 'ADMIN' ? 'Khu vực quản trị' : 'Không gian học tập'
  const pageTitle = isChat
    ? activeConversation?.title ?? 'Cuộc trò chuyện mới'
    : current?.label ?? 'Campus Assistant'

  function go(next: PageKey) {
    onNavigate(next)
    setMobileOpen(false)
  }

  function toggleSidebar() {
    if (window.matchMedia('(max-width: 960px)').matches) {
      setMobileOpen((open) => !open)
      return
    }
    setCollapsed((value) => !value)
  }

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'sidebar-open' : ''}`}
      >
        <div className="brand">
          <span className="brand-mark">
            <Icon name="spark" size={20} />
          </span>
          <span className="brand-text">
            <strong>Campus</strong>
            <small>Assistant</small>
          </span>
        </div>

        <nav className="nav" aria-label="Điều hướng chính">
          {navEntries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`nav-item ${entry.key === page ? 'nav-item-active' : ''}`}
              onClick={() => go(entry.key)}
            >
              <span className="nav-icon">
                <Icon name={entry.icon} size={18} />
              </span>
              <span className="nav-copy">
                <strong>{entry.label}</strong>
                <small>{entry.hint}</small>
              </span>
            </button>
          ))}
        </nav>

        {user.role === 'STUDENT' && page !== 'support' && (
          <SidebarConversations onOpenChat={() => go('chat')} />
        )}

        {page === 'support' && (
          <SidebarSupportConversations onOpenSupport={() => go('support')} />
        )}

        <div className="sidebar-foot">
          <button
            type="button"
            className={`user-card ${page === 'profile' ? 'user-card-active' : ''}`}
            onClick={() => go('profile')}
            title="Thông tin cá nhân"
            aria-current={page === 'profile' ? 'page' : undefined}
          >
            <span className="avatar">{initials(user.email.split('@')[0].replace(/[._-]+/g, ' '))}</span>
            <span className="user-copy">
              <strong>{user.email}</strong>
              <small>{user.role === 'ADMIN' ? 'Quản trị viên' : 'Sinh viên'}</small>
            </span>
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={onLogout}>
            <Icon name="logout" size={16} />
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleSidebar}
              aria-label="Ẩn/hiện thanh bên"
              title="Ẩn/hiện thanh bên"
            >
              <Icon name="menu" />
            </button>
            <div className="topbar-title">
              <span className="topbar-eyebrow">{pageEyebrow}</span>
              <strong title={pageTitle}>{pageTitle}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <span className={`role-chip role-${user.role.toLowerCase()}`}>
              {user.role === 'ADMIN' ? 'ADMIN' : 'STUDENT'}
            </span>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  )
}
