import { create } from 'zustand'
import { api, errorMessage } from '../api/client'
import type { Conversation, Message, RelatedDocument, ToolData } from '../api/types'
import { useAuthStore } from './authStore'
import { notify } from './uiStore'

export interface ChatMessageView {
  id: string
  role: 'STUDENT' | 'ASSISTANT'
  content: string
  createdAt: string
  relatedDocument?: RelatedDocument[]
  toolData?: ToolData[]
}

function toView(message: Message): ChatMessageView {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
  }
}

function localId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

interface ChatState {
  conversations: Conversation[]
  activeId: string | null
  messages: ChatMessageView[]
  loadingConversations: boolean
  loadingMessages: boolean
  sending: boolean
  error: string | null
  loadConversations: () => Promise<void>
  selectConversation: (id: string) => Promise<void>
  startNewConversation: () => void
  send: (text: string) => Promise<void>
  renameConversation: (id: string, title: string) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  reset: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeId: null,
  messages: [],
  loadingConversations: false,
  loadingMessages: false,
  sending: false,
  error: null,

  loadConversations: async () => {
    set({ loadingConversations: true, error: null })
    try {
      const conversations = await api.conversations.list()
      set({ conversations })
      if (conversations.length > 0) {
        useAuthStore.getState().setStudentId(conversations[0].studentId)
      }
      const activeId = get().activeId
      if (!activeId && conversations.length > 0) {
        await get().selectConversation(conversations[0].id)
      }
    } catch (error) {
      const message = errorMessage(error)
      set({ error: message })
    } finally {
      set({ loadingConversations: false })
    }
  },

  selectConversation: async (id) => {
    set({ activeId: id, loadingMessages: true, error: null })
    try {
      const history = await api.messages.list(id)
      set({ messages: history.map(toView) })
      const conversation = get().conversations.find((item) => item.id === id)
      if (conversation) {
        useAuthStore.getState().setStudentId(conversation.studentId)
      }
    } catch (error) {
      set({ error: errorMessage(error), messages: [] })
    } finally {
      set({ loadingMessages: false })
    }
  },

  startNewConversation: () => {
    set({ activeId: null, messages: [], error: null })
  },

  send: async (text) => {
    const content = text.trim()
    if (!content || get().sending) return

    set({ sending: true, error: null })
    const current = get().conversations.find((item) => item.id === get().activeId) ?? null
    let optimisticId: string | null = null

    try {
      optimisticId = localId('student')
      const optimisticMessage: ChatMessageView = {
        id: optimisticId,
        role: 'STUDENT',
        content,
        createdAt: new Date().toISOString(),
      }
      set((state) => ({ messages: [...state.messages, optimisticMessage] }))

      if (!current) {
        // No active conversation: let the backend generate the title and the
        // first exchange in a single call.
        const detail = await api.conversations.createWithMessage(content)
        const { messages: detailMessages, ...conversation } = detail
        set((state) => ({
          conversations: [conversation, ...state.conversations],
          activeId: conversation.id,
          messages: detailMessages.map(toView),
        }))
        useAuthStore.getState().setStudentId(conversation.studentId)
        return
      }

      const exchange = await api.messages.send(current.id, content)
      const studentMessage = toView(exchange.studentMessage)
      const assistantMessage: ChatMessageView = {
        ...toView(exchange.assistantMessage),
        relatedDocument: exchange.relatedDocument ?? [],
        toolData: exchange.toolData ?? [],
      }

      set((state) => ({
        messages: state.messages.flatMap((message) =>
          message.id === optimisticId ? [studentMessage, assistantMessage] : [message],
        ),
        conversations: [
          { ...current, updatedAt: assistantMessage.createdAt },
          ...state.conversations.filter((item) => item.id !== current.id),
        ],
      }))
      useAuthStore.getState().setStudentId(current.studentId)
    } catch (error) {
      const message = errorMessage(error)
      set((state) => ({
        messages: optimisticId
          ? state.messages.filter((item) => item.id !== optimisticId)
          : state.messages,
      }))

      // The backend stores the STUDENT message before calling the agent, so it
      // may already be in the database even when the agent call fails. Reload
      // to keep the UI in sync with what was actually persisted.
      if (current) {
        await get().selectConversation(current.id)
      } else {
        const previousIds = new Set(get().conversations.map((item) => item.id))
        try {
          const conversations = await api.conversations.list()
          const created = conversations.find((item) => !previousIds.has(item.id)) ?? null
          set({ conversations })
          if (created) {
            await get().selectConversation(created.id)
          }
        } catch {
          // keep the current view when the refresh also fails
        }
      }

      set({ error: message })
      notify.error(message)
    } finally {
      set({ sending: false })
    }
  },

  renameConversation: async (id, title) => {
    const trimmed = title.trim()
    if (!trimmed) return
    try {
      const updated = await api.conversations.patch(id, trimmed)
      set((state) => ({
        conversations: state.conversations.map((item) => (item.id === id ? updated : item)),
      }))
      notify.success('Đã đổi tên cuộc trò chuyện')
    } catch (error) {
      notify.error(errorMessage(error))
    }
  },

  deleteConversation: async (id) => {
    try {
      await api.conversations.remove(id)
      set((state) => ({
        conversations: state.conversations.filter((item) => item.id !== id),
        activeId: state.activeId === id ? null : state.activeId,
        messages: state.activeId === id ? [] : state.messages,
      }))
      notify.success('Đã xoá cuộc trò chuyện')
    } catch (error) {
      notify.error(errorMessage(error))
    }
  },

  reset: () => set({ conversations: [], activeId: null, messages: [], error: null }),
}))
