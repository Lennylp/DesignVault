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
export type Language = 'en' | 'de' | 'de-ost'
export interface PropertyDefinition { labelKey: string; type: string; initial?: unknown; required?: boolean; options?: string[]; targetType?: string; length?: number; min?: number; max?: number; format?: string }
export interface ObjectTypeDefinition { category: string; labelKey: string; singularLabelKey: string; required: string[]; displayName: string[]; properties: Record<string,PropertyDefinition> }
export interface ObjectSchema { schemaVersion: number; objectTypes: Record<string,ObjectTypeDefinition>; translations: Partial<Record<Language, Record<string, unknown>>> }
export type PropertyValue = string | number | boolean | number[] | string[] | null
export type Properties = Record<string, PropertyValue | undefined>

export interface DesignObject<T extends string, P extends Properties> {
  id: string
  type: T
  properties: P
}

export interface ColorProperties extends Properties {
  name: string
  hex?: string
  cmyk?: number[]
  pantone?: string
  ral?: string
  notes?: string
}
export type Color = DesignObject<'color', ColorProperties>

export interface FontProperties extends Properties {
  family: string
  style: string
  postscriptName?: string
  file: string
  storageRef?: string
}
export type Font = DesignObject<'font', FontProperties>

export interface ParagraphStyleProperties extends Properties {
  name: string
  fontId?: string
  pointSize?: number
  leading?: number | 'auto'
  colorId?: string
  basedOnId?: string | null
  nextStyleId?: string | null
}
export type ParagraphStyle = DesignObject<'paragraphStyle', ParagraphStyleProperties>

export interface ResourceProperties extends Properties {
  name: string
  type?: 'link' | 'image'
  url: string
  description?: string
  storageRef?: string
}
export type Resource = DesignObject<'resource', ResourceProperties>

export interface DesignSystem {
  colors: Color[]
  fonts: Font[]
  paragraphStyles: ParagraphStyle[]
  resources: Resource[]
  [category: string]: any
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
