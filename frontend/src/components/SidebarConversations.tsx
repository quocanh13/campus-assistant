import { useEffect, useRef, useState } from 'react'
import { useChatStore } from '../store/chatStore'
import { formatDateTime } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { ConfirmDialog } from './ConfirmDialog'

interface SidebarConversationsProps {
  onOpenChat: () => void
}

export function SidebarConversations({ onOpenChat }: SidebarConversationsProps) {
  const conversations = useChatStore((state) => state.conversations)
  const activeId = useChatStore((state) => state.activeId)
  const loadingConversations = useChatStore((state) => state.loadingConversations)
  const loadConversations = useChatStore((state) => state.loadConversations)
  const selectConversation = useChatStore((state) => state.selectConversation)
  const startNewConversation = useChatStore((state) => state.startNewConversation)
  const renameConversation = useChatStore((state) => state.renameConversation)
  const deleteConversation = useChatStore((state) => state.deleteConversation)

  const [renameTarget, setRenameTarget] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const loadedRef = useRef(false)

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    void loadConversations()
  }, [loadConversations])

  function openConversation(id: string) {
    void selectConversation(id)
    onOpenChat()
  }

  function newConversation() {
    startNewConversation()
    onOpenChat()
  }

  function beginRename(id: string) {
    const conversation = conversations.find((item) => item.id === id)
    setRenameTarget(id)
    setRenameValue(conversation?.title ?? '')
  }

  async function confirmRename() {
    if (!renameTarget) return
    setBusy(true)
    await renameConversation(renameTarget, renameValue)
    setBusy(false)
    setRenameTarget(null)
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    await deleteConversation(deleteTarget)
    setBusy(false)
    setDeleteTarget(null)
  }

  return (
    <div className="sidebar-conversations">
      <div className="sidebar-conversations-head">
        <span className="sidebar-conversations-title">Cuộc trò chuyện</span>
        <button
          type="button"
          className="icon-btn icon-btn-solid"
          onClick={newConversation}
          aria-label="Cuộc trò chuyện mới"
          title="Cuộc trò chuyện mới"
        >
          <Icon name="plus" size={16} />
        </button>
      </div>

      <div className="sidebar-conversation-list">
        {loadingConversations && <p className="list-hint">Đang tải…</p>}
        {!loadingConversations && conversations.length === 0 && (
          <p className="list-hint">Chưa có cuộc trò chuyện nào.</p>
        )}
        {conversations.map((conversation) => (
          <div
            key={conversation.id}
            className={`conversation-item ${conversation.id === activeId ? 'conversation-active' : ''}`}
          >
            <button
              type="button"
              className="conversation-main"
              onClick={() => void openConversation(conversation.id)}
            >
              <span className="conversation-icon">
                <Icon name="chat" size={15} />
              </span>
              <span className="conversation-copy">
                <strong>{conversation.title}</strong>
                <small>{formatDateTime(conversation.updatedAt)}</small>
              </span>
            </button>
            <span className="conversation-actions">
              <button
                type="button"
                className="mini-btn"
                onClick={() => beginRename(conversation.id)}
                aria-label="Đổi tên"
                title="Đổi tên"
              >
                <Icon name="edit" size={13} />
              </button>
              <button
                type="button"
                className="mini-btn mini-btn-danger"
                onClick={() => setDeleteTarget(conversation.id)}
                aria-label="Xoá"
                title="Xoá"
              >
                <Icon name="trash" size={13} />
              </button>
            </span>
          </div>
        ))}
      </div>

      <Modal
        open={renameTarget !== null}
        title="Đổi tên cuộc trò chuyện"
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setRenameTarget(null)}>
              Huỷ
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={confirmRename}
              disabled={busy || !renameValue.trim()}
            >
              {busy ? 'Đang lưu…' : 'Lưu'}
            </button>
          </>
        }
      >
        <label className="field">
          <span>Tên cuộc trò chuyện</span>
          <input
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            maxLength={200}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter') void confirmRename()
            }}
          />
        </label>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Xoá cuộc trò chuyện"
        message="Toàn bộ tin nhắn của cuộc trò chuyện này sẽ bị xoá và không thể khôi phục."
        busy={busy}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
