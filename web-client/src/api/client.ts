import type { DesignSystem, ObjectSchema, Permission, Repository, VersionMeta, VersionRecord } from '../types'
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
  const session = await request<{ repository: Repository; permission: Permission }>(`/session?request=${crypto.randomUUID()}`, token)
  if (!session?.repository || typeof session.repository.id !== 'string' || !session.repository.id.trim()) {
    throw new ApiError('Die Serverantwort enthält keine gültige Repository-ID. Bitte aktualisiere das DesignVault-WordPress-Plugin.', 'invalid_session')
  }
  return session
}

export async function getObjectSchema(id:string,token:string):Promise<ObjectSchema>{
  if (!id.trim()) throw new ApiError('Das Repository hat keine gültige ID. Bitte öffne es erneut über ein gültiges Token.', 'invalid_repository')
  const schema = (await request<{schema:ObjectSchema}>(`/repositories/${encodeURIComponent(id)}/schema`,token)).schema
  const types = schema?.objectTypes
  if (!types || typeof types !== 'object' || !['color','font','paragraphStyle','resource'].every(type => {
    const definition = types[type]
    return definition && typeof definition.category === 'string' && definition.category && definition.properties && typeof definition.properties === 'object'
  })) {
    throw new ApiError('Der Server hat kein gültiges Objektschema geliefert. Bitte aktualisiere das DesignVault-WordPress-Plugin.', 'invalid_schema')
  }
  return schema
}

/* --- Linear versioning API (spec §9) --- */

export async function getLatest(id: string, token: string): Promise<VersionRecord> {
  return (await request<{ version: VersionRecord }>(`/repositories/${encodeURIComponent(id)}/latest?r=${crypto.randomUUID()}`, token)).version
}

export async function getVersions(id: string, token: string): Promise<VersionMeta[]> {
  return (await request<{ versions: VersionMeta[] }>(`/repositories/${encodeURIComponent(id)}/versions?r=${crypto.randomUUID()}`, token)).versions
}

export async function getVersion(id: string, token: string, version: number): Promise<VersionRecord> {
  return (await request<{ version: VersionRecord }>(`/repositories/${encodeURIComponent(id)}/versions/${version}`, token)).version
}

export interface SaveVersionResult { status: 'saved' | 'unchanged'; version?: VersionRecord; message?: string }

export async function saveVersion(id: string, token: string, system: DesignSystem, comment: string): Promise<SaveVersionResult> {
  return request<SaveVersionResult>(`/repositories/${encodeURIComponent(id)}/versions`, token, { method: 'POST', body: JSON.stringify({ system, comment }) })
}

export async function restoreVersion(id: string, token: string, version: number): Promise<VersionRecord> {
  return (await request<{ version: VersionRecord }>(`/repositories/${encodeURIComponent(id)}/versions/${version}/restore`, token, { method: 'POST', body: JSON.stringify({}) })).version
}

export async function compareVersions(id: string, token: string, a: number, b: number): Promise<{ from: number; to: number; diff: Record<string, { added: unknown[]; removed: unknown[]; changed: unknown[] }> }> {
  return request(`/repositories/${encodeURIComponent(id)}/versions/compare?a=${a}&b=${b}`, token)
}

/* --- Fonts --- */

export interface UploadedFont { family: string; style: string; postscriptName: string; file: string; storageRef?: string }
export interface DesignVaultMedia { id: string; title: string; fileName: string; mimeType: string; url: string }

/** Upload a single font cut. The server stores the file and returns basic
 *  metadata (family/style from the filename); the fields remain editable. */
export async function uploadFontFile(id: string, token: string, file: File): Promise<UploadedFont> {
  const form = new FormData()
  form.append('file', file)
  const result = await request<{ font: UploadedFont }>(`/repositories/${encodeURIComponent(id)}/fonts`, token, { method: 'POST', body: form })
  return { family: result.font.family, style: result.font.style, postscriptName: result.font.postscriptName, file: result.font.file, storageRef: result.font.storageRef }
}

export async function listVaultMedia(id: string, token: string, kind: 'font'|'resource'): Promise<DesignVaultMedia[]> {
  const result = await request<{media:DesignVaultMedia[]}>(`/repositories/${encodeURIComponent(id)}/media?kind=${kind}`, token)
  return result.media
}
export async function uploadVaultResource(id: string, token: string, file: File): Promise<DesignVaultMedia> {
  const form=new FormData();form.append('file',file)
  const result=await request<{media:DesignVaultMedia}>(`/repositories/${encodeURIComponent(id)}/media`,token,{method:'POST',body:form})
  return result.media
}
