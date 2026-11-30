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

export interface AttributeDefinition {
  key: string
  label: string
  type: 'text' | 'textarea' | 'hex' | 'number' | 'cmyk' | 'boolean' | 'select' | string
  required?: boolean
  editable?: boolean
  copyable?: boolean
  options?: string[]
  validation?: { min?: number; max?: number; pattern?: string }
  layout?: 'hero' | 'primary' | 'default' | 'full-width' | 'multiline' | string
}

export interface ObjectDefinition {
  label: string
  attributes: AttributeDefinition[]
  presentation?: { hero?: { key: string; titleKey?: string; valueKey?: string; appearance?: 'color' | 'text' | string } }
}
export type AttributeSchema = Record<string, ObjectDefinition>

export interface DesignObject {
  id: string
  type: string
  name: string
  value?: string
  description?: string
  [key: string]: unknown
}

/* --- Linear versioning model (spec §3) --- */

export interface Color {
  id: string
  name: string
  model: string   // e.g. Process | Spot
  space: string   // e.g. CMYK
  value: number[] // CMYK channels [c, m, y, k]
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

export interface DesignSystem {
  colors: Color[]
  fonts: Font[]
  paragraphStyles: ParagraphStyle[]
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
