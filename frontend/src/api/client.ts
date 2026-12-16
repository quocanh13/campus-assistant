import type {
  Account,
  Admin,
  BaseResponse,
  ChatExchange,
  Conversation,
  ConversationDetail,
  DocumentItem,
  LoginResult,
  Major,
  Message,
  Student,
  SupportConversation,
  SupportMessage,
  SupportState,
  Unit,
} from './types'

/**
 * Base URL for core-service. Empty/relative values (e.g. `/api`) use the Vite
 * dev proxy locally or the reverse proxy in production. Set
 * `VITE_API_BASE_URL` to an absolute URL to call a backend on another origin.
 */
const CORE_PREFIX = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export class ApiError extends Error {
  status: number
  code?: string
  detail?: { field: string; message: string }[]

  constructor(
    message: string,
    status: number,
    code?: string,
    detail?: { field: string; message: string }[],
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.detail && error.detail.length > 0) {
      return error.detail.map((item) => item.message).join(', ')
    }
    return error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'Đã có lỗi xảy ra, vui lòng thử lại'
}

function toCamelCase(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase())
}

/**
 * The backend serializes DTOs as snake_case. The UI models are camelCase, so
 * responses are converted once here instead of in every page.
 */
function camelize<T>(value: unknown): T {
  if (Array.isArray(value)) {
    return value.map((item) => camelize(item)) as T
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[toCamelCase(key)] = camelize(item)
    }
    return result as T
  }
  return value as T
}

async function request<T>(prefix: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const isForm = init.body instanceof FormData

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
  if (init.body && !isForm && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${prefix}${path}`, { ...init, headers })
  } catch {
    throw new ApiError('Không kết nối được tới server', 0)
  }

  const text = await response.text()
  let payload: BaseResponse<T> | null = null
  if (text) {
    try {
      payload = JSON.parse(text) as BaseResponse<T>
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && accessToken) {
      window.dispatchEvent(new Event('campus:unauthorized'))
    }
    throw new ApiError(
      payload?.message ?? `Lỗi ${response.status}`,
      response.status,
      payload?.code,
      payload?.detail,
    )
  }

  return camelize<T>(payload?.data ?? null)
}

const core = <T,>(path: string, init?: RequestInit) => request<T>(CORE_PREFIX, path, init)

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
})

const patch = (body: unknown): RequestInit => ({
  method: 'PATCH',
  body: JSON.stringify(body),
})

export const api = {
  login: (email: string, password: string) =>
    core<LoginResult>('/auth/login', json({ email, password })),

  accounts: {
    get: (id: string) => core<Account>(`/accounts/${id}`),
    create: (body: { email: string; password: string; role: 'STUDENT' | 'ADMIN' }) =>
      core<Account>('/accounts', json(body)),
  },

  students: {
    me: () => core<Student>('/students/me'),
    get: (id: number) => core<Student>(`/students/${id}`),
    create: (body: { id: number; account_id: string; name: string; cohort: number; major: string }) =>
      core<Student>('/students', json(body)),
    patch: (id: number, body: { name?: string; cohort?: number; major?: string }) =>
      core<Student>(`/students/${id}`, patch(body)),
    remove: (id: number) => core<void>(`/students/${id}`, { method: 'DELETE' }),
  },

  admins: {
    me: () => core<Admin>('/admins/me'),
    list: (index = 0, limit = 10) => core<Admin[]>(`/admins?index=${index}&limit=${limit}`),
    create: (body: { id: number; account_id: string; name: string }) =>
      core<Admin>('/admins', json(body)),
    patch: (id: number, body: { name: string }) => core<Admin>(`/admins/${id}`, patch(body)),
    remove: (id: number) => core<void>(`/admins/${id}`, { method: 'DELETE' }),
  },

  documents: {
    list: (index = 0, limit = 10) =>
      core<DocumentItem[]>(`/documents?index=${index}&limit=${limit}`),
    count: () => core<number>('/documents/count'),
    get: (id: string) => core<DocumentItem>(`/documents/${id}`),
    upload: (form: FormData) => core<{ id: string; name?: string }>('/documents', {
      method: 'POST',
      body: form,
    }),
    patch: (id: string, body: Record<string, unknown>) =>
      core<DocumentItem>(`/documents/${id}`, patch(body)),
    remove: (id: string) => core<DocumentItem>(`/documents/${id}`, { method: 'DELETE' }),
    file: async (id: string, download: boolean): Promise<Blob> => {
      const headers = new Headers()
      if (accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`)
      }
      const response = await fetch(
        `${CORE_PREFIX}/documents/${id}/${download ? 'download' : 'view'}`,
        { headers },
      )
      if (!response.ok) {
        let message = `Lỗi ${response.status}`
        try {
          const payload = (await response.json()) as BaseResponse<unknown>
          message = payload.message ?? message
        } catch {
          // keep the default message
        }
        throw new ApiError(message, response.status)
      }
      return response.blob()
    },
  },

  majors: {
    list: () => core<Major[]>('/majors'),
    get: (code: string) => core<Major>(`/majors/${code}`),
    create: (body: {
      code: string
      name: string
      instruction_language: string
      unit_code: string
      program_type?: string
    }) => core<Major>('/majors', json(body)),
    patch: (
      code: string,
      body: {
        name?: string
        instruction_language?: string
        unit_code?: string
        program_type?: string
      },
    ) => core<Major>(`/majors/${code}`, patch(body)),
    remove: (code: string) => core<void>(`/majors/${code}`, { method: 'DELETE' }),
  },

  units: {
    list: () => core<Unit[]>('/units'),
    create: (body: { code: string; name: string }) => core<Unit>('/units', json(body)),
    remove: (code: string) => core<void>(`/units/${code}`, { method: 'DELETE' }),
  },

  conversations: {
    list: () => core<Conversation[]>('/student-agent-conversations'),
    get: (id: string) => core<Conversation>(`/student-agent-conversations/${id}`),
    create: (title?: string) =>
      core<Conversation>('/student-agent-conversations', json(title ? { title } : {})),
    createWithMessage: (content: string) =>
      core<ConversationDetail>('/new-student-agent-conversation', json({ content })),
    patch: (id: string, title: string) =>
      core<Conversation>(`/student-agent-conversations/${id}`, patch({ title })),
    remove: (id: string) =>
      core<void>(`/student-agent-conversations/${id}`, { method: 'DELETE' }),
  },

  messages: {
    list: (conversationId: string) =>
      core<Message[]>(`/student-agent-conversations/${conversationId}/messages`),
    send: (conversationId: string, content: string) =>
      core<ChatExchange>(
        `/student-agent-conversations/${conversationId}/messages`,
        json({ content }),
      ),
  },

  support: {
    /** Conversations of the signed-in student/admin. */
    list: () => core<SupportConversation[]>('/me/student-admin-conversations'),
    /** Every student-admin conversation, used by the support history lookup. */
    listAll: () => core<SupportConversation[]>('/student-admin-conversations'),
    create: (body: { admin_id: string; title?: string }) =>
      core<SupportConversation>('/student-admin-conversations', json(body)),
    patch: (id: string, body: { state?: SupportState; title?: string }) =>
      core<SupportConversation>(`/student-admin-conversations/${id}`, patch(body)),
    messages: {
      list: (conversationId: string) =>
        core<SupportMessage[]>(
          `/student-admin-conversations/${conversationId}/messages?index=0&limit=0`,
        ),
      send: (conversationId: string, content: string) =>
        core<SupportMessage>(
          `/student-admin-conversations/${conversationId}/messages`,
          json({ content }),
        ),
    },
  },
}
