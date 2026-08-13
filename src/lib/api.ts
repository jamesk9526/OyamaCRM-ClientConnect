const defaultBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8556/api'

export function getApiBase(): string {
  if (typeof window === 'undefined') return defaultBase
  return localStorage.getItem('oyama-api-base') || defaultBase
}

export function setApiBase(value: string): void {
  localStorage.setItem('oyama-api-base', value.replace(/\/$/, ''))
}

export async function initializeApiBase(): Promise<{ apiBaseUrl: string; requiresSetup: boolean }> {
  if (!window.desktop) return { apiBaseUrl: getApiBase(), requiresSetup: false }
  const saved = await window.desktop.getApiBaseUrl()
  if (!saved) return { apiBaseUrl: defaultBase, requiresSetup: true }
  setApiBase(saved)
  return { apiBaseUrl: saved, requiresSetup: false }
}

export async function saveApiBase(value: string): Promise<string> {
  const normalized = window.desktop
    ? await window.desktop.setApiBaseUrl(value)
    : value.trim().replace(/\/$/, '')
  setApiBase(normalized)
  return normalized
}

export async function verifyApiBase(value: string): Promise<void> {
  const normalized = value.trim().replace(/\/$/, '')
  let response: Response
  try { response = await fetch(`${normalized}/health`, { headers: { Accept: 'application/json' } }) }
  catch { throw new Error('Cannot reach this API server. Check the address and network connection.') }
  if (!response.ok) throw new Error(`The API health check failed (${response.status})`)
  const result = await response.json() as { status?: string }
  if (result.status !== 'ok') throw new Error('This address did not return a valid Oyama API health response')
}

export async function getSetupStatus(value: string): Promise<{ requiresAdmin: boolean }> {
  const normalized = value.trim().replace(/\/$/, '')
  const response = await fetch(`${normalized}/setup/status`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Could not read server setup status (${response.status})`)
  return response.json() as Promise<{ requiresAdmin: boolean }>
}

export async function createInitialAdmin<T>(value: string, input: { setupToken: string; email: string; password: string; firstName: string; lastName: string }): Promise<T> {
  const normalized = value.trim().replace(/\/$/, '')
  const response = await fetch(`${normalized}/setup/admin`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(input)
  })
  const body = await response.json().catch(() => ({})) as T & { error?: string }
  if (!response.ok) throw new Error(body.error || `Administrator setup failed (${response.status})`)
  return body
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
