import { QueryClient } from '@tanstack/react-query'

import { ApiError } from './api'

/**
 * Free-tier API hosts cold-start slowly, so network failures and 5xx responses are retried with
 * backoff. Client errors (4xx) are final: retrying a validation failure never helps.
 */
export function createQueryClient(opts: { retry?: boolean } = {}) {
  const retry = opts.retry ?? true
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: retry
          ? (count: number, err: unknown) =>
              count < 3 && !(err instanceof ApiError && err.status >= 400 && err.status < 500)
          : false,
        retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 8000),
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  })
}
