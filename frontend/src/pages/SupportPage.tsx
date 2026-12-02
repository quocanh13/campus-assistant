import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { api, errorMessage } from '../api/client'
import type { Admin, SupportConversation, SupportMessage, SupportState } from '../api/types'
import { useAuthStore } from '../store/authStore'
import { notify } from '../store/uiStore'
import { EmptyState } from '../components/Page'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'
import { formatDateTime } from '../utils/format'

const POLL_INTERVAL = 8000

const STATE_LABEL: Record<SupportState, string> = {
  PENDING: 'Đang chờ phản hồi',
  DONE: 'Đã hoàn tất',
}

function sameMessages(left: SupportMessage[], right: SupportMessage[]): boolean {
  if (left.length !== right.length) return false
  return left.every(
    (message, index) =>
      message.id === right[index].id &&
      message.content === right[index].content &&
      message.role === right[index].role,
  )
}

export function SupportPage() {
  const user = useAuthStore((state) => state.user)
  const isStudent = user?.role === 'STUDENT'

  const [conversations, setConversations] = useState<SupportConversation[]>([])
  const [admins, setAdmins] = useState<Admin[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<SupportMessage[]>([])

  const [loadingList, setLoadingList] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [stateBusy, setStateBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [composerOpen, setComposerOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newAdminId, setNewAdminId] = useState('')
  const [creating, setCreating] = useState(false)

  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const adminNames = useMemo(
    () => new Map(admins.map((admin) => [admin.id, admin.name])),
    [admins],
  )
  const activeConversation =
    conversations.find((conversation) => conversation.id === activeId) ?? null

  const counterpart = activeConversation
    ? isStudent
      ? adminNames.get(activeConversation.adminId) ??
        `Giáo viên #${activeConversation.adminId}`
      : `Sinh viên #${activeConversation.studentId}`
    : ''

  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      setLoadingList(true)
      setError(null)
      try {
        const list = await api.support.list()
        if (cancelled) return
        setConversations(list)
        if (list.length > 0) {
          setActiveId((current) => current ?? list[0].id)
        }
      } catch (bootstrapError) {
        if (!cancelled) setError(errorMessage(bootstrapError))
      } finally {
        if (!cancelled) setLoadingList(false)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isStudent) return
    let cancelled = false

    void api.admins
      .list(0, 100)
      .then((list) => {
        if (!cancelled) setAdmins(list)
      })
      .catch(() => {
        // The picker will show an empty state if the list cannot be loaded.
      })

    return () => {
      cancelled = true
    }
  }, [isStudent])

  useEffect(() => {
    if (!activeId) {
      setMessages([])
      return
    }

    let cancelled = false
    setMessages([])
    setLoadingMessages(true)
    setError(null)

    void api.support.messages
      .list(activeId)
      .then((list) => {
        if (!cancelled) {
          setMessages((current) => (sameMessages(current, list) ? current : list))
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(errorMessage(loadError))
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeId])

  useEffect(() => {
    if (!activeId || sending) return
    const timer = window.setInterval(() => {
      void api.support.messages
        .list(activeId)
        .then((list) => {
          setMessages((current) => (sameMessages(current, list) ? current : list))
        })
        .catch(() => {
          // Keep the current messages; the next tick retries.
        })
    }, POLL_INTERVAL)

    return () => window.clearInterval(timer)
  }, [activeId, sending])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])

  async function refresh() {
    setRefreshing(true)
    try {
      const list = await api.support.list()
      setConversations(list)
      const stillActive = list.some((conversation) => conversation.id === activeId)
      if (!stillActive) {
        setActiveId(list[0]?.id ?? null)
      } else if (activeId) {
        const history = await api.support.messages.list(activeId)
        setMessages((current) => (sameMessages(current, history) ? current : history))
      }
    } catch (refreshError) {
      notify.error(errorMessage(refreshError))
    } finally {
      setRefreshing(false)
    }
  }

  async function sendCurrent() {
    const content = input.trim()
    if (!content || !activeId || sending || !user) return

    const optimistic: SupportMessage = {
      id: `local-${Date.now()}`,
      conversationId: activeId,
      role: isStudent ? 'STUDENT' : 'ADMIN',
      content,
      createdAt: new Date().toISOString(),
    }

    setSending(true)
    setInput('')
    setError(null)
    setMessages((current) => [...current, optimistic])

    try {
      const saved = await api.support.messages.send(activeId, content)
      setMessages((current) =>
        current.map((message) => (message.id === optimistic.id ? saved : message)),
      )
      setConversations((current) =>
        current
          .map((conversation) =>
            conversation.id === activeId
              ? { ...conversation, updatedAt: saved.createdAt }
              : conversation,
          )
          .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
      )
    } catch (sendError) {
      const message = errorMessage(sendError)
      setMessages((current) =>
        current.filter((item) => item.id !== optimistic.id),
      )
      setInput(content)
      setError(message)
      notify.error(message)
    } finally {
      setSending(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void sendCurrent()
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendCurrent()
    }
  }

  async function openComposer() {
    setComposerOpen(true)
    if (admins.length === 0) {
      try {
        const list = await api.admins.list(0, 100)
        setAdmins(list)
        if (list.length === 1) setNewAdminId(list[0].accountId)
      } catch (adminError) {
        notify.error(errorMessage(adminError))
      }
    } else if (admins.length === 1 && !newAdminId) {
      setNewAdminId(admins[0].accountId)
    }
  }

  async function createConversation() {
    if (!newAdminId) {
      notify.error('Vui lòng chọn giáo viên')
      return
    }

    setCreating(true)
    try {
      const conversation = await api.support.create({
        admin_id: newAdminId,
        title: newTitle.trim() || 'Câu hỏi hỗ trợ',
      })
      setConversations((current) => [conversation, ...current])
      setActiveId(conversation.id)
      setMessages([])
      setNewTitle('')
      setNewAdminId('')
      setComposerOpen(false)
      notify.success('Đã tạo cuộc trò chuyện với giáo viên')
      window.setTimeout(() => inputRef.current?.focus(), 0)
    } catch (createError) {
      notify.error(errorMessage(createError))
    } finally {
      setCreating(false)
    }
  }

  async function toggleState() {
    if (!activeConversation || isStudent) return
    const nextState: SupportState =
      activeConversation.state === 'DONE' ? 'PENDING' : 'DONE'

    setStateBusy(true)
    try {
      const updated = await api.support.patch(activeConversation.id, { state: nextState })
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === updated.id ? updated : conversation,
        ),
      )
      notify.success(
        nextState === 'DONE'
          ? 'Đã đánh dấu cuộc trò chuyện hoàn tất'
          : 'Đã mở lại cuộc trò chuyện',
      )
    } catch (patchError) {
      notify.error(errorMessage(patchError))
    } finally {
      setStateBusy(false)
    }
  }

  if (!user) return null

  return (
    <div className="support-page">
      <aside className="support-sidebar">
        <div className="support-sidebar-head">
          <div className="support-sidebar-copy">
            <strong>{isStudent ? 'Hỏi đáp giáo viên' : 'Hộp thư sinh viên'}</strong>
            <small>
              {isStudent ? 'Trao đổi trực tiếp với giáo viên' : 'Câu hỏi từ sinh viên'}
            </small>
          </div>
          <div className="support-head-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => void refresh()}
              aria-label="Tải lại"
              title="Tải lại"
              disabled={refreshing}
            >
              <Icon name="refresh" size={16} />
            </button>
            {isStudent && (
              <button
                type="button"
                className="icon-btn icon-btn-solid"
                onClick={() => void openComposer()}
                aria-label="Nhắn tin cho giáo viên"
                title="Nhắn tin cho giáo viên"
              >
                <Icon name="plus" size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="support-list">
          {loadingList && <p className="list-hint">Đang tải…</p>}
          {!loadingList && conversations.length === 0 && (
            <p className="list-hint">
              {isStudent
                ? 'Chưa có cuộc trò chuyện nào. Nhấn + để bắt đầu hỏi giáo viên.'
                : 'Chưa có câu hỏi nào được giao cho bạn.'}
            </p>
          )}
          {conversations.map((conversation) => {
            const itemCounterpart = isStudent
              ? adminNames.get(conversation.adminId) ??
                `Giáo viên #${conversation.adminId}`
              : `Sinh viên #${conversation.studentId}`
            return (
              <button
                key={conversation.id}
                type="button"
                className={`support-item ${conversation.id === activeId ? 'support-item-active' : ''}`}
                onClick={() => setActiveId(conversation.id)}
              >
                <span className="support-item-icon">
                  <Icon name={isStudent ? 'admin' : 'student'} size={16} />
                </span>
                <span className="support-item-copy">
                  <strong>{conversation.title}</strong>
                  <small>
                    {itemCounterpart} · {formatDateTime(conversation.updatedAt)}
                  </small>
                </span>
                <span
                  className={`support-state support-state-${conversation.state.toLowerCase()}`}
                >
                  {conversation.state === 'DONE' ? 'Xong' : 'Chờ'}
                </span>
              </button>
            )
          })}
        </div>
      </aside>

      <section className="chat-main support-main">
        {activeConversation ? (
          <>
            <header className="support-chat-head">
              <div className="support-chat-title">
                <strong title={activeConversation.title}>{activeConversation.title}</strong>
                <small>
                  {counterpart} · {STATE_LABEL[activeConversation.state]}
                </small>
              </div>
              {!isStudent && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void toggleState()}
                  disabled={stateBusy}
                >
                  <Icon name="check" size={15} />
                  {activeConversation.state === 'DONE' ? 'Mở lại' : 'Hoàn tất'}
                </button>
              )}
            </header>

            {error && (
              <div className="alert alert-error chat-alert">
                <Icon name="info" size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="message-scroll">
              {loadingMessages && messages.length === 0 && (
                <p className="list-hint">Đang tải tin nhắn…</p>
              )}

              {!loadingMessages && messages.length === 0 && (
                <p className="list-hint">
                  Chưa có tin nhắn. Hãy gửi lời chào hoặc câu hỏi đầu tiên.
                </p>
              )}

              {messages.map((message) => {
                const mine = isStudent ? message.role === 'STUDENT' : message.role === 'ADMIN'
                const label = mine
                  ? 'Bạn'
                  : message.role === 'ADMIN'
                    ? 'Giáo viên'
                    : 'Sinh viên'
                return (
                  <article
                    key={message.id}
                    className={`message ${mine ? 'message-student' : 'message-agent'}`}
                  >
                    <span className="message-avatar">
                      <Icon name={message.role === 'ADMIN' ? 'admin' : 'profile'} size={16} />
                    </span>
                    <div className="message-body">
                      <div
                        className="message-bubble"
                        style={
                          mine
                            ? { background: '#000000', borderColor: '#000000', color: '#ffffff' }
                            : undefined
                        }
                      >
                        {message.content}
                      </div>
                      <div className="message-meta">
                        <span>{label}</span>
                        <span>{formatDateTime(message.createdAt)}</span>
                      </div>
                    </div>
                  </article>
                )
              })}

              {sending && (
                <article className="message message-agent">
                  <span className="message-avatar">
                    <Icon name="headset" size={16} />
                  </span>
                  <div className="message-body">
                    <div className="message-bubble typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </article>
              )}

              <div ref={endRef} />
            </div>

            <form className="composer" onSubmit={submit}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onComposerKeyDown}
                placeholder="Nhập tin nhắn cho giáo viên… (Enter để gửi, Shift + Enter để xuống dòng)"
                rows={2}
                disabled={sending}
              />
              <button
                type="submit"
                className="btn btn-primary composer-send"
                disabled={!input.trim() || sending}
                aria-label="Gửi tin nhắn"
              >
                <Icon name="send" size={18} />
              </button>
            </form>
          </>
        ) : (
          <div className="support-empty">
            <EmptyState
              icon={<Icon name="headset" size={26} />}
              title="Chọn cuộc trò chuyện"
              message={
                isStudent
                  ? 'Chọn một cuộc trò chuyện trong danh sách bên trái hoặc tạo cuộc trò chuyện mới để hỏi giáo viên.'
                  : 'Chọn một câu hỏi từ sinh viên trong danh sách bên trái để trả lời.'
              }
              action={
                isStudent ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void openComposer()}
                  >
                    <Icon name="plus" size={16} />
                    Tạo cuộc trò chuyện
                  </button>
                ) : undefined
              }
            />
          </div>
        )}
      </section>

      <Modal
        open={composerOpen}
        title="Nhắn tin cho giáo viên"
        description="Chọn giáo viên bạn muốn trao đổi."
        onClose={() => setComposerOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setComposerOpen(false)}
            >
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
