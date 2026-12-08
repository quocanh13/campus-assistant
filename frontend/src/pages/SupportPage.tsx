import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { SupportState } from '../api/types'
import { useAuthStore } from '../store/authStore'
import { useSupportStore } from '../store/supportStore'
import { EmptyState } from '../components/Page'
import { Icon } from '../components/Icon'
import { MessageContent } from '../components/MessageContent'
import { formatDateTime } from '../utils/format'

const POLL_INTERVAL = 8000

const STATE_LABEL: Record<SupportState, string> = {
  PENDING: 'Đang chờ phản hồi',
  DONE: 'Đã hoàn tất',
}

export function SupportPage() {
  const user = useAuthStore((state) => state.user)
  const isStudent = user?.role === 'STUDENT'

  const conversations = useSupportStore((state) => state.conversations)
  const admins = useSupportStore((state) => state.admins)
  const activeId = useSupportStore((state) => state.activeId)
  const messages = useSupportStore((state) => state.messages)
  const loadingMessages = useSupportStore((state) => state.loadingMessages)
  const sending = useSupportStore((state) => state.sending)
  const stateBusy = useSupportStore((state) => state.stateBusy)
  const error = useSupportStore((state) => state.error)
  const openComposer = useSupportStore((state) => state.openComposer)
  const sendMessage = useSupportStore((state) => state.sendMessage)
  const toggleState = useSupportStore((state) => state.toggleState)
  const reloadMessages = useSupportStore((state) => state.reloadMessages)

  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const adminNames = useMemo(
    () => new Map(admins.map((admin) => [admin.id, admin.name])),
    [admins],
  )

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeId) ?? null
  const isDone = activeConversation?.state === 'DONE'

  const counterpart = activeConversation
    ? isStudent
      ? adminNames.get(activeConversation.adminId) ??
        `Giáo viên #${activeConversation.adminId}`
      : `Sinh viên #${activeConversation.studentId}`
    : ''

  useEffect(() => {
    if (!activeId || sending) return
    const timer = window.setInterval(() => {
      void reloadMessages()
    }, POLL_INTERVAL)

    return () => window.clearInterval(timer)
  }, [activeId, sending, reloadMessages])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])

  useEffect(() => {
    if (activeId) inputRef.current?.focus()
  }, [activeId])

  async function sendCurrent() {
    const content = input.trim()
    if (!content || !activeId || sending || isDone) return

    setInput('')
    const ok = await sendMessage(content)
    if (!ok) setInput(content)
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

  if (!user) return null

  return (
    <div className="support-page">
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
                        <MessageContent text={message.content} />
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

            {isDone ? (
              <div className="composer composer-locked">
                <Icon name="check" size={16} />
                <span>
                  Cuộc trò chuyện đã hoàn tất. Giáo viên cần mở lại để tiếp tục trao đổi.
                </span>
              </div>
            ) : (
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
            )}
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
    </div>
  )
}
