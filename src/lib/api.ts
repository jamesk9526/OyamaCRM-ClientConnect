const defaultBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8556/api'

export function getApiBase(): string {
  if (typeof window === 'undefined') return defaultBase
  return localStorage.getItem('oyama-api-base') || defaultBase
}

export function setApiBase(value: string): void {
  localStorage.setItem('oyama-api-base', value.replace(/\/$/, ''))
}

export function getToken(): string | null {
  return typeof window === 'undefined' ? null : sessionStorage.getItem('oyama-session')
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem('oyama-session', token)
  else sessionStorage.removeItem('oyama-session')
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try { response = await fetch(`${getApiBase()}${path}`, { ...options, headers }) }
  catch { throw new Error('Cannot reach the server. Check the API address and your network connection.') }
  const body = await response.json().catch(() => ({})) as { error?: string }
  if (!response.ok) {
    if (response.status === 401) setToken(null)
    throw new Error(body.error || `Request failed (${response.status})`)
  }
  return body as T
}
