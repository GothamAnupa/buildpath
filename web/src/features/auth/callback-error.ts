/** Supabase reports OAuth / email-link problems in the query string or the URL hash. */
export function readCallbackError(search: string, hash: string): string | null {
  for (const raw of [search, hash.replace(/^#/, '')]) {
    const params = new URLSearchParams(raw)
    const message = params.get('error_description') ?? params.get('error')
    if (message) return message.replace(/\+/g, ' ')
  }
  return null
}
