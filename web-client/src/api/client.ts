import type { AttributeSchema, DesignObject, DesignSystem, Permission, Repository, VersionMeta, VersionRecord } from '../types'
import { t } from '../i18n/messages'

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
const baseUrl = (configuredBaseUrl || (typeof window !== 'undefined' ? `${window.location.origin}/wp-json/designvault/v1` : '')).replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status?: number, readonly details?: unknown) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  if (!baseUrl) throw new ApiError(t('apiNotConfigured'), 'configuration_error')
  let response: Response
  try {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${token}`)
    headers.set('Accept', 'application/json')
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
    response = await fetch(`${baseUrl}${path}`, { ...init, headers, cache: 'no-store' })
  } catch {
    throw new ApiError(t('networkError'), 'network_error')
  }
  const responseText = await response.text()
  let body: any = null
  try { body = responseText ? JSON.parse(responseText) : null } catch { body = null }
  if (!response.ok) {
    const error = body?.error || body
    const message = error?.message || `${response.status === 404 ? t('repositoryNotFound') : t('requestFailed')} (HTTP ${response.status}).`
    throw new ApiError(message, error?.code || 'request_failed', response.status, error?.details)
  }
  if (!body || !Object.prototype.hasOwnProperty.call(body, 'data')) throw new ApiError(t('requestFailed'), 'invalid_response', response.status)
  return body.data as T
}

export async function openSession(token: string): Promise<{ repository: Repository; permission: Permission }> {
  return request<{ repository: Repository; permission: Permission }>(`/session?request=${crypto.randomUUID()}`, token)
}

export async function getRepositoryObjects(id: string, token: string): Promise<DesignObject[]> {
  return (await getBranchObjects(id, token, 'main')).objects
}

export interface Branch { name: string; version: string; updatedAt?: string }
export interface BranchObjects { objects: DesignObject[]; branch: string; version: string }

export async function getBranchObjects(id: string, token: string, branch: string): Promise<BranchObjects> {
  return request<BranchObjects>(`/repositories/${encodeURIComponent(id)}/objects?branch=${encodeURIComponent(branch)}`, token)
}

export async function getAttributeSchema(id: string, token: string): Promise<AttributeSchema> {
  return (await request<{ schema: AttributeSchema }>(`/repositories/${encodeURIComponent(id)}/schema`, token)).schema
}

export async function getBranches(id: string, token: string): Promise<Branch[]> {
  return (await request<{ branches: Branch[] }>(`/repositories/${encodeURIComponent(id)}/branches`, token)).branches
}

export async function createBranch(id: string, token: string, name: string, from: string): Promise<Branch> {
  return (await request<{ branch: Branch }>(`/repositories/${encodeURIComponent(id)}/branches`, token, { method: 'POST', body: JSON.stringify({ name, from }) })).branch
}

export async function saveObjects(id: string, token: string, branch: string, objects: DesignObject[]): Promise<BranchObjects> {
  return request<BranchObjects>(`/repositories/${encodeURIComponent(id)}/objects?branch=${encodeURIComponent(branch)}`, token, { method: 'POST', body: JSON.stringify({ objects }) })
}

export async function uploadImport(id: string, token: string, branch: string, format: 'font' | 'idml', file: File): Promise<BranchObjects & { imported: number }> {
  const form = new FormData()
  form.append('format', format)
  form.append('branch', branch)
  form.append('file', file)
  return request<BranchObjects & { imported: number }>(`/repositories/${encodeURIComponent(id)}/imports`, token, { method: 'POST', body: form })
}

export async function exportBranch(id: string, token: string, branch: string, format: 'json' | 'css'): Promise<{ blob: Blob; version: string }> {
  if (!baseUrl) throw new ApiError(t('apiNotConfigured'), 'configuration_error')
  let response: Response
  try {
    response = await fetch(`${baseUrl}/repositories/${encodeURIComponent(id)}/export?branch=${encodeURIComponent(branch)}&format=${format}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, cache: 'no-store' })
  } catch {
    throw new ApiError(t('networkError'), 'network_error')
  }
  if (!response.ok) {
    const responseText = await response.text()
    let body: any = null
    try { body = responseText ? JSON.parse(responseText) : null } catch { body = null }
    const error = body?.error || body
    throw new ApiError(error?.message || `${t('requestFailed')} (HTTP ${response.status}).`, error?.code || 'export_failed', response.status)
  }
  const envelope = await response.json()
  const result = envelope?.data
  if (!result || result.format !== format) throw new ApiError(t('requestFailed'), 'invalid_export')
  const content = format === 'json' ? JSON.stringify(result.content, null, 2) : result.content
  return { blob: new Blob([content], { type: format === 'json' ? 'application/json' : 'text/css' }), version: result.version }
}
