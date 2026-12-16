import { useEffect, useMemo, useRef, useState } from 'react'
import { api, errorMessage } from '../api/client'
import type { Admin, SupportConversation, SupportMessage } from '../api/types'
import { EmptyState, PageHeader } from '../components/Page'
import { Icon } from '../components/Icon'
import { MessageContent } from '../components/MessageContent'
import { notify } from '../store/uiStore'
import { formatDateTime } from '../utils/format'

export function SupportHistoryPage() {
  const [conversations, setConversations] = useState<SupportConversation[]>([])
  const [admins, setAdmins] = useState<Admin[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadToken, setReloadToken] = useState(0)
  const [search, setSearch] = useState('')

  const [selected, setSelected] = useState<SupportConversation | null>(null)
  const [messages, setMessages] = useState<SupportMessage[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const endRef = useRef<HTMLDivElement | null>(null)

  const adminNames = useMemo(
    () => new Map(admins.map((admin) => [admin.id, admin.name])),
    [admins],
  )

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const [conversationList, adminList] = await Promise.all([
          api.support.listAll(),
          api.admins.list(0, 100),
        ])
        if (cancelled) return
        setConversations(conversationList.filter((conversation) => conversation.state === 'DONE'))
        setAdmins(adminList)
      } catch (error) {
        if (!cancelled) notify.error(errorMessage(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  useEffect(() => {
    if (!selected || loadingMessages) return
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [loadingMessages, messages.length, selected])

  const visibleConversations = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return conversations
    return conversations.filter((conversation) => {
      const adminName = adminNames.get(conversation.adminId) ?? ''
      return (
        conversation.title.toLowerCase().includes(term) ||
        adminName.toLowerCase().includes(term) ||
        String(conversation.studentId).includes(term)
      )
    })
  }, [adminNames, conversations, search])

  function adminNameOf(conversation: SupportConversation) {
    return adminNames.get(conversation.adminId) ?? `Giáo viên #${conversation.adminId}`
  }

  async function openConversation(conversation: SupportConversation) {
    setSelected(conversation)
    setMessages([])
    setLoadingMessages(true)
    try {
      const history = await api.support.messages.list(conversation.id)
      setMessages(history)
    } catch (error) {
      notify.error(errorMessage(error))
    } finally {
      setLoadingMessages(false)
    }
  }

  function backToList() {
    setSelected(null)
    setMessages([])
  }

  if (selected) {
    return (
      <div className="support-page">
        <section className="chat-main support-main">
          <header className="support-chat-head">
            <div className="support-chat-head-left">
              <button
                type="button"
                className="icon-btn"
                onClick={backToList}
                aria-label="Quay lại danh sách cuộc trò chuyện"
                title="Quay lại danh sách"
              >
                <Icon name="chevronLeft" size={18} />
              </button>
              <div className="support-chat-title">
                <strong title={selected.title}>{selected.title}</strong>
                <small>
                  {adminNameOf(selected)} · Đã hoàn tất · {formatDateTime(selected.updatedAt)}
                </small>
              </div>
            </div>
          </header>

          <div className="message-scroll">
            {loadingMessages && messages.length === 0 && (
              <p className="list-hint">Đang tải tin nhắn…</p>
            )}

            {!loadingMessages && messages.length === 0 && (
              <p className="list-hint">Cuộc trò chuyện chưa có tin nhắn.</p>
            )}

            {messages.map((message) => {
              const mine = message.role === 'STUDENT'
              return (
                <article
                  key={message.id}
                  className={`message ${mine ? 'message-student' : 'message-agent'}`}
                >
                  <span className="message-avatar">
                    <Icon name={mine ? 'profile' : 'admin'} size={16} />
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
                      <span>{mine ? 'Bạn' : 'Giáo viên'}</span>
                      <span>{formatDateTime(message.createdAt)}</span>
                    </div>
                  </div>
                </article>
              )
            })}

            <div ref={endRef} />
          </div>

          <div className="composer composer-locked">
            <Icon name="check" size={16} />
            <span>Cuộc trò chuyện đã hoàn tất.</span>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Hỗ trợ"
        title="Tra cứu hỗ trợ"
        subtitle="Xem lại toàn bộ cuộc trò chuyện giữa sinh viên và giáo viên đã hoàn tất."
        actions={
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setReloadToken((value) => value + 1)}
            disabled={loading}
          >
            <Icon name="refresh" size={16} />
            Làm mới
          </button>
        }
      />

      <div className="card table-card">
        <div className="table-toolbar">
          <label className="search-box">
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo tiêu đề, mã sinh viên hoặc tên giáo viên…"
            />
          </label>
          <span className="muted">{visibleConversations.length} cuộc trò chuyện</span>
        </div>

        {loading ? (
          <div className="table-loading">
            <span className="spinner" />
            Đang tải lịch sử hỗ trợ…
          </div>
        ) : visibleConversations.length === 0 ? (
          <EmptyState
            icon={<Icon name="inbox" size={26} />}
            title={
              conversations.length === 0
                ? 'Chưa có cuộc trò chuyện đã hoàn tất'
                : 'Không tìm thấy kết quả'
            }
            message={
              conversations.length === 0
                ? 'Các cuộc trò chuyện với giáo viên sau khi hoàn tất sẽ xuất hiện tại đây.'
                : 'Thử từ khoá khác hoặc xoá bộ lọc.'
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tiêu đề</th>
                  <th>Sinh viên</th>
                  <th>Giáo viên</th>
                  <th>Cập nhật</th>
                  <th>Trạng thái</th>
                  <th className="align-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleConversations.map((conversation) => (
                  <tr key={conversation.id}>
                    <td>
                      <strong>{conversation.title}</strong>
                    </td>
                    <td>SV {conversation.studentId}</td>
                    <td>{adminNameOf(conversation)}</td>
                    <td>{formatDateTime(conversation.updatedAt)}</td>
                    <td>
                      <span className="badge badge-soft">Đã hoàn tất</span>
                    </td>
                    <td className="align-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void openConversation(conversation)}
                      >
                        <Icon name="eye" size={15} />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
