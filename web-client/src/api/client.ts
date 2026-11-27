import type { Permission, Repository } from '../types'

const baseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status?: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, token: string): Promise<T> {
  if (!baseUrl) throw new ApiError('Die API-Adresse ist nicht konfiguriert.', 'configuration_error')
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
  } catch {
    throw new ApiError('Der Server ist nicht erreichbar. Prüfe API-Adresse und Verbindung.', 'network_error')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = body?.error
    const message = error?.message || (response.status === 404 ? 'Repository nicht gefunden.' : 'Die Anfrage ist fehlgeschlagen.')
    throw new ApiError(message, error?.code || 'request_failed', response.status)
  }
  return body.data as T
}

export async function openRepository(idOrSlug: string, token: string): Promise<{ repository: Repository; permission: Permission }> {
  const result = await request<{ repository: Repository; permission: Permission }>(`/repositories/${encodeURIComponent(idOrSlug)}`, token)
  return result
}
