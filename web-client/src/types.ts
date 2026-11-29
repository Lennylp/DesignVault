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
