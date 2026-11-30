export interface Repository {
  id: string
  slug: string
  name: string
  description: string
  ownerId: number
  createdAt: string
  url: string
}

export type Permission = 'read' | 'write'

/* --- Linear versioning model (spec §3) --- */

/**
 * A corporate-design color. RGB, CMYK, Pantone and RAL are all maintained by
 * hand and never auto-converted — integrations pick the representation they need.
 * Unset representations are an empty array ([]) or empty string.
 */
export interface Color {
  id: string
  name: string
  hex: string
  rgb: number[]    // [r, g, b] 0–255
  cmyk: number[]   // [c, m, y, k] 0–100
  pantone: string
  ral: string
  notes?: string
}

export interface Font {
  id: string
  family: string
  style: string
  postscriptName: string
  file: string
}

export interface ParagraphStyle {
  id: string
  name: string
  fontId: string
  pointSize: number
  leading: number
  colorId: string
  basedOnId: string | null
  nextStyleId: string | null
}

export interface Resource {
  id: string
  name: string
  type: 'link' | 'image'
  url: string
  description: string
}

export interface DesignSystem {
  colors: Color[]
  fonts: Font[]
  paragraphStyles: ParagraphStyle[]
  resources: Resource[]
}

export interface VersionMeta {
  version: number
  createdAt: string | null
  changeDescription: string
  comment: string | null
}

export interface VersionRecord extends VersionMeta {
  snapshot: DesignSystem
}

export interface ValidationError { field: string; objectId: string; message: string }
