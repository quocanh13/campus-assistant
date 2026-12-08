import { useEffect, useMemo, useRef } from 'react'
import type { Admin, SupportConversation } from '../api/types'
import { useAuthStore } from '../store/authStore'
import { useSupportStore } from '../store/supportStore'
import { formatDateTime } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'

interface SidebarSupportConversationsProps {
  onOpenSupport: () => void
}

export function SidebarSupportConversations({ onOpenSupport }: SidebarSupportConversationsProps) {
  const user = useAuthStore((state) => state.user)
  const isStudent = user?.role === 'STUDENT'

  const conversations = useSupportStore((state) => state.conversations)
  const admins = useSupportStore((state) => state.admins)
  const activeId = useSupportStore((state) => state.activeId)
  const loadingConversations = useSupportStore((state) => state.loadingConversations)
  const refreshing = useSupportStore((state) => state.refreshing)
  const composerOpen = useSupportStore((state) => state.composerOpen)
  const newTitle = useSupportStore((state) => state.newTitle)
  const newAdminId = useSupportStore((state) => state.newAdminId)
  const creating = useSupportStore((state) => state.creating)
  const loadConversations = useSupportStore((state) => state.loadConversations)
  const loadAdmins = useSupportStore((state) => state.loadAdmins)
  const refreshConversations = useSupportStore((state) => state.refreshConversations)
  const selectConversation = useSupportStore((state) => state.selectConversation)
  const openComposer = useSupportStore((state) => state.openComposer)
  const closeComposer = useSupportStore((state) => state.closeComposer)
  const setNewTitle = useSupportStore((state) => state.setNewTitle)
  const setNewAdminId = useSupportStore((state) => state.setNewAdminId)
  const createConversation = useSupportStore((state) => state.createConversation)

  const loadedRef = useRef(false)

  const adminNames = useMemo(
    () => new Map(admins.map((admin: Admin) => [admin.id, admin.name])),
    [admins],
  )

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    void loadConversations()
    if (isStudent) void loadAdmins()
  }, [isStudent, loadConversations, loadAdmins])

  function select(id: string) {
    void selectConversation(id)
    onOpenSupport()
  }

  function startNew() {
    onOpenSupport()
    void openComposer()
  }

  const pendingConversations = conversations.filter(
    (conversation) => conversation.state === 'PENDING',
  )
  const doneConversations = conversations.filter(
    (conversation) => conversation.state === 'DONE',
  )

  function renderConversation(conversation: SupportConversation) {
    const counterpart = isStudent
      ? adminNames.get(conversation.adminId) ?? `Giáo viên #${conversation.adminId}`
      : `Sinh viên #${conversation.studentId}`
    return (
      <div
        key={conversation.id}
        className={`conversation-item ${conversation.id === activeId ? 'conversation-active' : ''}`}
      >
        <button
          type="button"
          className="conversation-main"
          onClick={() => select(conversation.id)}
        >
          <span className="conversation-icon">
            <Icon name={isStudent ? 'admin' : 'student'} size={15} />
          </span>
          <span className="conversation-copy">
            <strong>{conversation.title}</strong>
            <small>
              {conversation.state === 'DONE' ? 'Đã xong' : 'Đang chờ'} · {counterpart} ·{' '}
              {formatDateTime(conversation.updatedAt)}
            </small>
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="sidebar-conversations">
      <div className="sidebar-conversations-head">
        <span className="sidebar-conversations-title">Cuộc trò chuyện</span>
        <div className="support-head-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void refreshConversations()}
            aria-label="Tải lại"
            title="Tải lại"
            disabled={refreshing}
          >
            <Icon name="refresh" size={15} />
          </button>
          {isStudent && (
            <button
              type="button"
              className="icon-btn icon-btn-solid"
              onClick={startNew}
              aria-label="Nhắn tin cho giáo viên"
              title="Nhắn tin cho giáo viên"
            >
              <Icon name="plus" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="sidebar-conversation-list">
        {loadingConversations && conversations.length === 0 && (
          <p className="list-hint">Đang tải…</p>
        )}

        {!loadingConversations && conversations.length === 0 && (
          <p className="list-hint">
            {isStudent
              ? 'Chưa có cuộc trò chuyện với giáo viên. Nhấn + để bắt đầu.'
              : 'Chưa có câu hỏi nào được giao cho bạn.'}
          </p>
        )}

        {pendingConversations.length > 0 && (
          <p className="sidebar-conversation-group">
            Đang chờ
            <span className="sidebar-conversation-count">{pendingConversations.length}</span>
          </p>
        )}
        {pendingConversations.map(renderConversation)}

        {doneConversations.length > 0 && (
          <p className="sidebar-conversation-group">
            Đã hoàn tất
            <span className="sidebar-conversation-count">{doneConversations.length}</span>
          </p>
        )}
        {doneConversations.map(renderConversation)}
      </div>

      <Modal
        open={composerOpen}
        title="Nhắn tin cho giáo viên"
        description="Chọn giáo viên bạn muốn trao đổi."
        onClose={closeComposer}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeComposer}>
              Huỷ
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void createConversation()}
              disabled={creating || !newAdminId}
            >
              {creating ? 'Đang tạo…' : 'Bắt đầu'}
            </button>
          </>
        }
      >
        {admins.length === 0 ? (
          <p className="list-hint">Chưa có giáo viên nào trong hệ thống.</p>
        ) : (
          <div className="form-stack">
            <label className="field">
              <span>Giáo viên</span>
              <select
                value={newAdminId}
                onChange={(event) => setNewAdminId(event.target.value)}
              >
                <option value="">— Chọn giáo viên —</option>
                {admins.map((admin) => (
                  <option key={admin.id} value={admin.accountId}>
                    {admin.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Tiêu đề (không bắt buộc)</span>
              <input
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                maxLength={200}
                placeholder="Ví dụ: Cần tư vấn môn học"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void createConversation()
                }}
              />
            </label>
          </div>
        )}
      </Modal>
    </div>
  )
}
