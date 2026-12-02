import type { Profile, ProfilePatch } from '../features/profile/types'

/** Error body shape used by the BuildPath API: { code, message, details }. */
export class ApiError extends Error {
  status: number
  code: string
  details: unknown

  constructor(status: number, code: string, message: string, details: unknown = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export class ApiClient {
  private baseUrl: string
  private getToken: () => Promise<string | null>
  private fetchImpl: FetchLike

  constructor(
    baseUrl: string,
    getToken: () => Promise<string | null>,
    fetchImpl: FetchLike = (input, init) => fetch(input, init),
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.getToken = getToken
    this.fetchImpl = fetchImpl
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    const token = await this.getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    let res: Response
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection and try again.')
    }

    const text = await res.text()
    let data: unknown = undefined
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = undefined
      }
    }

    if (!res.ok) {
      const e = (data ?? {}) as { code?: string; message?: string; details?: unknown }
      throw new ApiError(
        res.status,
        e.code ?? `http_${res.status}`,
        e.message ?? `Request failed (${res.status})`,
        e.details ?? {},
      )
    }
    return data as T
  }

  health() {
    return this.request<{ status: string; service: string }>('GET', '/health')
  }

  getMe() {
    return this.request<Profile>('GET', '/me')
  }

  updateMe(patch: ProfilePatch) {
    return this.request<Profile>('PATCH', '/me', patch)
  }
}

/** A readable message for any thrown value, including FastAPI validation details. */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'validation_error' && Array.isArray(err.details)) {
      const first = err.details[0] as { msg?: string } | undefined
      if (first?.msg) return first.msg.replace(/^Value error, /, '')
    }
    return err.message
  }
  return 'Something went wrong. Please try again.'
}
