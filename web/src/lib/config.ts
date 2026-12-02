/** Build-time configuration (Vite env). Only public values live here. */
export const config = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
}

export function isSupabaseConfigured(c: Pick<typeof config, 'supabaseUrl' | 'supabaseAnonKey'> = config) {
  return (
    c.supabaseUrl !== '' &&
    c.supabaseAnonKey !== '' &&
    !c.supabaseUrl.includes('YOUR-') &&
    !c.supabaseAnonKey.includes('YOUR-')
  )
}
