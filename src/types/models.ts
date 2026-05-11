export interface RoleRights {
  checked: string[]
  halfChecked?: string[]
}

export interface Role {
  id: number
  roleName: string
  roleType: number
  rights: RoleRights
}

export interface User {
  id: number
  username: string
  password: string | number
  roleState: boolean
  default: boolean
  region: string
  roleId: number
  role?: Role
}

export interface RightItem {
  id: number
  label: string
  key: string
  grade: number
  pagepermisson?: boolean
  routepermisson?: boolean
  rightId?: number
  children?: RightItem[]
}

export interface Category {
  id: number
  label: string
  value: string
}

export interface Region {
  id: number
  title: string
  value: string
}

export interface News {
  id: number
  label: string
  content: string
  region: string
  author: string
  roleId: number
  categoryId: number
  category?: Category
  role?: Role
  summary?: string
  keywords?: string
  auditState: number
  publishState: number
  createTime: number
  publishTime?: number
  star: number
  view: number
}
