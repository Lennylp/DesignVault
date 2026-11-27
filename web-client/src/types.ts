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
