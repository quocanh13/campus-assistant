import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useChatStore } from '../store/chatStore'
import { Icon } from '../components/Icon'
import { EmptyState } from '../components/Page'
import { MessageContent } from '../components/MessageContent'
import { formatDateTime } from '../utils/format'

const SUGGESTIONS = [
  'Thông tin của tôi gồm những gì?',
  'Ngành CNTT khoa học máy tính học bằng ngôn ngữ gì?',
  'Có tài liệu nào về quy chế đào tạo không?',
  'Hôm nay là ngày bao nhiêu?',
]

export function ChatPage() {
  const messages = useChatStore((state) => state.messages)
  const loadingMessages = useChatStore((state) => state.loadingMessages)
  const sending = useChatStore((state) => state.sending)
  const error = useChatStore((state) => state.error)
  const send = useChatStore((state) => state.send)

  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])

  async function sendCurrent() {
    if (!input.trim() || sending) return
    const text = input
    setInput('')
    await send(text)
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

  return (
    <div className="chat-page">
      <section className="chat-main">
        {error && (
          <div className="alert alert-error chat-alert">
            <Icon name="info" size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="message-scroll">
          {loadingMessages && <p className="list-hint">Đang tải tin nhắn…</p>}

          {!loadingMessages && messages.length === 0 && (
            <EmptyState
              icon={<Icon name="spark" size={26} />}
              title="Bắt đầu cuộc trò chuyện"
              message="Hỏi về thông tin sinh viên, ngành học, tài liệu hoặc bất kỳ điều gì liên quan đến học vụ."
              action={
                <div className="suggestions">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="suggestion"
                      onClick={() => void send(suggestion)}
                      disabled={sending}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              }
            />
          )}

          {messages.map((message) => (
            <article
              key={message.id}
              className={`message ${message.role === 'STUDENT' ? 'message-student' : 'message-agent'}`}
            >
              <span className="message-avatar">
                {message.role === 'STUDENT' ? (
                  <Icon name="profile" size={16} />
                ) : (
                  <Icon name="spark" size={16} />
                )}
              </span>
              <div className="message-body">
                <div className={`message-bubble ${message.role === 'ASSISTANT' ? 'agent-bubble' : ''}`}>
                  {message.role === 'ASSISTANT' ? (
                    <MessageContent text={message.content} />
                  ) : (
                    message.content
                  )}
                </div>
                <div className="message-meta">
                  <span>{message.role === 'STUDENT' ? 'Bạn' : 'Trợ lý'}</span>
                  <span>{formatDateTime(message.createdAt)}</span>
                </div>

                {message.relatedDocument && message.relatedDocument.length > 0 && (
                  <div className="source-list">
                    <span className="source-label">
                      <Icon name="document" size={13} />
                      Nguồn tham khảo
                    </span>
                    {message.relatedDocument.map((source) => (
                      <span key={source.documentId} className="source-chip">
                        {source.documentId.slice(0, 8)}… · đoạn {source.chunkIndexes.join(', ')}
                      </span>
                    ))}
                  </div>
                )}

                {message.toolData && message.toolData.length > 0 && (
                  <details className="tool-details">
                    <summary>
                      <Icon name="info" size={13} />
                      Dữ liệu công cụ ({message.toolData.length})
                    </summary>
                    <pre>{JSON.stringify(message.toolData, null, 2)}</pre>
                  </details>
                )}
              </div>
            </article>
          ))}

          {sending && (
            <article className="message message-agent">
              <span className="message-avatar">
                <Icon name="spark" size={16} />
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
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onComposerKeyDown}
            placeholder="Nhập câu hỏi của bạn… (Enter để gửi, Shift + Enter để xuống dòng)"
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
      </section>
    </div>
  )
}
