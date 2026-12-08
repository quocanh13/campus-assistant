import { create } from 'zustand'
import { ApiError, api, errorMessage } from '../api/client'
import type { Admin, SupportConversation, SupportMessage, SupportState } from '../api/types'
import { useAuthStore } from './authStore'
import { notify } from './uiStore'

function sameMessages(left: SupportMessage[], right: SupportMessage[]): boolean {
  if (left.length !== right.length) return false
  return left.every(
    (message, index) =>
      message.id === right[index].id &&
      message.content === right[index].content &&
      message.role === right[index].role,
  )
}

function sortByUpdated(list: SupportConversation[]): SupportConversation[] {
  return [...list].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

interface SupportStore {
  conversations: SupportConversation[]
  admins: Admin[]
  activeId: string | null
  messages: SupportMessage[]
  loadingConversations: boolean
  loadingMessages: boolean
  sending: boolean
  refreshing: boolean
  stateBusy: boolean
  creating: boolean
  composerOpen: boolean
  newTitle: string
  newAdminId: string
  error: string | null
  loadConversations: () => Promise<void>
  refreshConversations: () => Promise<void>
  loadAdmins: () => Promise<void>
  selectConversation: (id: string) => Promise<void>
  reloadMessages: () => Promise<void>
  sendMessage: (content: string) => Promise<boolean>
  openComposer: () => Promise<void>
  closeComposer: () => void
  setNewTitle: (value: string) => void
  setNewAdminId: (value: string) => void
  createConversation: () => Promise<void>
  toggleState: () => Promise<void>
  reset: () => void
}

export const useSupportStore = create<SupportStore>((set, get) => ({
  conversations: [],
  admins: [],
  activeId: null,
  messages: [],
  loadingConversations: false,
  loadingMessages: false,
  sending: false,
  refreshing: false,
  stateBusy: false,
  creating: false,
  composerOpen: false,
  newTitle: '',
  newAdminId: '',
  error: null,

  loadConversations: async () => {
    set({ loadingConversations: true, error: null })
    try {
      const list = await api.support.list()
      const current = get().activeId
      const nextActive =
        current && list.some((item) => item.id === current) ? current : list[0]?.id ?? null
      set({ conversations: list })
      if (nextActive) {
        await get().selectConversation(nextActive)
      } else {
        set({ activeId: null, messages: [] })
      }
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      set({ loadingConversations: false })
    }
  },

  refreshConversations: async () => {
    set({ refreshing: true })
    try {
      const list = await api.support.list()
      set({ conversations: list })
      const current = get().activeId
      const stillActive = current && list.some((item) => item.id === current)
      if (stillActive) {
        await get().reloadMessages()
      } else {
        const nextActive = list[0]?.id ?? null
        set({ activeId: nextActive, messages: [] })
        if (nextActive) await get().selectConversation(nextActive)
      }
    } catch (error) {
      notify.error(errorMessage(error))
    } finally {
      set({ refreshing: false })
    }
  },

  loadAdmins: async () => {
    if (get().admins.length > 0) return
    try {
      const list = await api.admins.list(0, 100)
      set({ admins: list })
      if (list.length === 1 && !get().newAdminId) {
        set({ newAdminId: list[0].accountId })
      }
    } catch {
      // The picker shows an empty state when admins cannot be loaded.
    }
  },

  selectConversation: async (id) => {
    const sameConversation = get().activeId === id
    set({
      activeId: id,
      loadingMessages: true,
      error: null,
      ...(sameConversation ? {} : { messages: [] }),
    })
    try {
      const history = await api.support.messages.list(id)
      set((state) => ({
        messages: sameMessages(state.messages, history) ? state.messages : history,
      }))
    } catch (error) {
      set({ error: errorMessage(error), messages: [] })
    } finally {
      set({ loadingMessages: false })
    }
  },

  reloadMessages: async () => {
    const id = get().activeId
    if (!id) return
    try {
      const history = await api.support.messages.list(id)
      set((state) =>
        state.activeId === id && !sameMessages(state.messages, history)
          ? { messages: history }
          : {},
      )
    } catch {
      // Keep the current messages; the next poll retries.
    }
  },

  sendMessage: async (content) => {
    const text = content.trim()
    const activeId = get().activeId
    const user = useAuthStore.getState().user
    if (!text || !activeId || get().sending || !user) return false

    const conversation = get().conversations.find((item) => item.id === activeId)
    if (conversation?.state === 'DONE') {
      notify.error('Cuộc trò chuyện đã hoàn tất. Vui lòng mở lại trước khi gửi tin nhắn.')
      return false
    }

    const optimistic: SupportMessage = {
      id: `local-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      conversationId: activeId,
      role: user.role === 'STUDENT' ? 'STUDENT' : 'ADMIN',
      content: text,
      createdAt: new Date().toISOString(),
    }

    set((state) => ({
      sending: true,
      error: null,
      messages: [...state.messages, optimistic],
    }))

    try {
      const saved = await api.support.messages.send(activeId, text)
      set((state) => ({
        messages: state.messages.map((message) =>
          message.id === optimistic.id ? saved : message,
        ),
        conversations: sortByUpdated(
          state.conversations.map((conversation) =>
            conversation.id === activeId
              ? { ...conversation, updatedAt: saved.createdAt }
              : conversation,
          ),
        ),
      }))
      return true
    } catch (error) {
      const conversationDone = error instanceof ApiError && error.code === 'CONVERSATION_DONE'
      const message = conversationDone
        ? 'Cuộc trò chuyện đã hoàn tất. Vui lòng mở lại trước khi gửi tin nhắn.'
        : errorMessage(error)
      set((state) => ({
        messages: state.messages.filter((item) => item.id !== optimistic.id),
        error: message,
        conversations: conversationDone
          ? state.conversations.map((conversation) =>
              conversation.id === activeId ? { ...conversation, state: 'DONE' } : conversation,
            )
          : state.conversations,
      }))
      notify.error(message)
      return false
    } finally {
      set({ sending: false })
    }
  },

  openComposer: async () => {
    set({ composerOpen: true })
    await get().loadAdmins()
    const admins = get().admins
    if (admins.length === 1 && !get().newAdminId) {
      set({ newAdminId: admins[0].accountId })
    }
  },

  closeComposer: () => set({ composerOpen: false, newTitle: '', newAdminId: '' }),

  setNewTitle: (value) => set({ newTitle: value }),

  setNewAdminId: (value) => set({ newAdminId: value }),

  createConversation: async () => {
    const { newAdminId, newTitle } = get()
    if (!newAdminId) {
      notify.error('Vui lòng chọn giáo viên')
      return
    }

    set({ creating: true })
    try {
      const conversation = await api.support.create({
        admin_id: newAdminId,
        title: newTitle.trim() || 'Câu hỏi hỗ trợ',
      })
      set((state) => ({
        conversations: [conversation, ...state.conversations],
        activeId: conversation.id,
        messages: [],
        composerOpen: false,
        newTitle: '',
        newAdminId: '',
        error: null,
      }))
      notify.success('Đã tạo cuộc trò chuyện với giáo viên')
    } catch (error) {
      notify.error(errorMessage(error))
    } finally {
      set({ creating: false })
    }
  },

  toggleState: async () => {
    const active = get().conversations.find((item) => item.id === get().activeId) ?? null
    if (!active) return

    const nextState: SupportState = active.state === 'DONE' ? 'PENDING' : 'DONE'
    set({ stateBusy: true })
    try {
      const updated = await api.support.patch(active.id, { state: nextState })
      set((state) => ({
        conversations: state.conversations.map((conversation) =>
          conversation.id === updated.id ? updated : conversation,
        ),
      }))
      notify.success(
        nextState === 'DONE'
          ? 'Đã đánh dấu cuộc trò chuyện hoàn tất'
          : 'Đã mở lại cuộc trò chuyện',
      )
    } catch (error) {
      notify.error(errorMessage(error))
    } finally {
      set({ stateBusy: false })
    }
  },

  reset: () =>
    set({
      conversations: [],
      admins: [],
      activeId: null,
      messages: [],
      loadingConversations: false,
      loadingMessages: false,
      sending: false,
      refreshing: false,
      stateBusy: false,
      creating: false,
      composerOpen: false,
      newTitle: '',
      newAdminId: '',
      error: null,
    }),
}))
