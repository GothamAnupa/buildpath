import { describe, expect, it, vi } from 'vitest'

import { ApiClient, ApiError, describeError } from './api'

type F = (input: string, init?: RequestInit) => Promise<Response>

const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? '' : JSON.stringify(body), { status })

function client(fetchImpl: F, token: string | null = 'tok') {
  return new ApiClient('http://api.test/api/v1/', async () => token, fetchImpl)
}

describe('ApiClient', () => {
  it('sends the bearer token and parses JSON', async () => {
    const f = vi.fn<F>().mockResolvedValue(reply(200, { id: 'u1' }))
    const res = await client(f).getMe()
    expect(res).toEqual({ id: 'u1' })
    const [url, init] = f.mock.calls[0]!
    if (!init) throw new Error('no init')
    expect(url).toBe('http://api.test/api/v1/me') // trailing slash on base is normalised
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })

  it('omits Authorization when signed out', async () => {
    const f = vi.fn<F>().mockResolvedValue(reply(200, { status: 'ok' }))
    await client(f, null).health()
    expect((f.mock.calls[0]![1]!.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('PATCHes a JSON body', async () => {
    const f = vi.fn<F>().mockResolvedValue(reply(200, {}))
    await client(f).updateMe({ display_name: 'A' })
    const init = f.mock.calls[0]![1]!
    expect(init.method).toBe('PATCH')
    expect(init.body).toBe('{"display_name":"A"}')
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
  })

  it('maps the API error body to ApiError', async () => {
    const f = vi.fn<F>().mockResolvedValue(reply(422, { code: 'http_422', message: 'Nope', details: { a: 1 } }))
    await expect(client(f).getMe()).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'http_422',
      message: 'Nope',
      details: { a: 1 },
    })
  })

  it('copes with non-JSON error bodies', async () => {
    const f = vi.fn<F>().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }))
    await expect(client(f).getMe()).rejects.toMatchObject({ status: 502, code: 'http_502' })
  })

  it('reports an unreachable server as a network error', async () => {
    const f = vi.fn<F>().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(client(f).getMe()).rejects.toMatchObject({ status: 0, code: 'network_error' })
  })
})

describe('describeError', () => {
  it('shows the API message', () => {
    expect(describeError(new ApiError(422, 'http_422', 'Cannot complete onboarding'))).toBe(
      'Cannot complete onboarding',
    )
  })
  it('unwraps FastAPI validation details', () => {
    const err = new ApiError(422, 'validation_error', 'Invalid request', [
      { msg: 'Value error, Pick at least one working day' },
    ])
    expect(describeError(err)).toBe('Pick at least one working day')
  })
  it('hides unknown errors behind a generic message', () => {
    expect(describeError(new Error('secret internals'))).toBe('Something went wrong. Please try again.')
  })
})
