/** IANA timezone of the browser, e.g. "Asia/Kolkata". Falls back to UTC. */
export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}
