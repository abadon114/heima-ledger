import {
  MAX_CATEGORY_ICON_LENGTH,
  MAX_CATEGORY_NAME_LENGTH
} from '../../shared/constants'
import type {
  Category,
  CategoryGroup,
  CreateCategoryInput,
  UpdateCategoryInput
} from '../../shared/types'
import { UserFacingError } from '../errors'
import { getDb } from './index'
import type { Db } from './schema'

interface CategoryRow {
  id: number
  parentId: number | null
  name: string
  icon: string
  sortOrder: number
  isPreset: number
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isPreset: row.isPreset === 1
  }
}

function bySortOrder(a: Category, b: Category): number {
  return a.sortOrder - b.sortOrder || a.id - b.id
}

function getCategoryById(db: Db, id: number): Category | null {
  const row = db
    .prepare(
      `SELECT id, parent_id AS parentId, name, icon,
              sort_order AS sortOrder, is_preset AS isPreset
       FROM categories
       WHERE id = ?`
    )
    .get(id) as unknown as CategoryRow | undefined

  return row ? mapCategoryRow(row) : null
}

function normalizeName(name: unknown): string {
  if (typeof name !== 'string') {
    throw new UserFacingError('分类名称不能为空')
  }

  const trimmed = name.trim()
  if (trimmed.length === 0) {
    throw new UserFacingError('分类名称不能为空')
  }

  if ([...trimmed].length > MAX_CATEGORY_NAME_LENGTH) {
    throw new UserFacingError(`分类名称不能超过 ${MAX_CATEGORY_NAME_LENGTH} 个字`)
  }

  return trimmed
}

function normalizeIcon(icon: unknown, fallback = '📌'): string {
  if (typeof icon !== 'string') return fallback

  const trimmed = icon.trim()
  if (trimmed.length === 0) return fallback

  if ([...trimmed].length > MAX_CATEGORY_ICON_LENGTH) {
    throw new UserFacingError('分类图标不正确')
  }

  return trimmed
}

function assertNoDuplicate(
  db: Db,
  name: string,
  parentId: number | null,
  excludeId: number | null = null
): void {
  const conditions = ['name = ?']
  const params: Array<string | number> = [name]

  if (parentId === null) {
    conditions.push('parent_id IS NULL')
  } else {
    conditions.push('parent_id = ?')
    params.push(parentId)
  }

  if (excludeId !== null) {
    conditions.push('id <> ?')
    params.push(excludeId)
  }

  const row = db
    .prepare(`SELECT id FROM categories WHERE ${conditions.join(' AND ')}`)
    .get(...params)

  if (row) {
    throw new UserFacingError('同一层级下已有同名分类')
  }
}

export function listCategoryTree(db: Db = getDb()): CategoryGroup[] {
  const rows = db
    .prepare(
      `SELECT id, parent_id AS parentId, name, icon,
              sort_order AS sortOrder, is_preset AS isPreset
       FROM categories`
    )
    .all() as unknown as CategoryRow[]

  const roots = new Map<number, CategoryGroup>()
  const children = new Map<number, Category[]>()

  for (const row of rows) {
    const category = mapCategoryRow(row)

    if (category.parentId === null) {
      roots.set(category.id, { ...category, children: [] })
    } else {
      const list = children.get(category.parentId) ?? []
      list.push(category)
      children.set(category.parentId, list)
    }
  }

  const result = [...roots.values()]
  for (const root of result) {
    root.children = (children.get(root.id) ?? []).sort(bySortOrder)
  }
  return result.sort(bySortOrder)
}

export function createCategory(db: Db, input: CreateCategoryInput): Category {
  if (!input || typeof input !== 'object') {
    throw new UserFacingError('分类数据不正确')
  }

  const name = normalizeName(input.name)
  let parentId: number | null = null
  let icon = ''

  if (input.parentId !== null && input.parentId !== undefined) {
    if (!Number.isInteger(input.parentId) || input.parentId <= 0) {
      throw new UserFacingError('上级分类不正确')
    }

    const parent = getCategoryById(db, input.parentId)
    if (!parent) {
      throw new UserFacingError('上级分类不存在')
    }
    if (parent.parentId !== null) {
      throw new UserFacingError('只能在第一级分类下新增小类')
    }

    parentId = parent.id
  } else {
    icon = normalizeIcon(input.icon)
  }

  assertNoDuplicate(db, name, parentId)

  const sortRow = (
    parentId === null
      ? db
          .prepare(
            'SELECT COALESCE(MAX(sort_order), 0) AS maxSort FROM categories WHERE parent_id IS NULL'
          )
          .get()
      : db
          .prepare(
            'SELECT COALESCE(MAX(sort_order), 0) AS maxSort FROM categories WHERE parent_id = ?'
          )
          .get(parentId)
  ) as { maxSort: number }

  const now = new Date().toISOString()
  const result = db
    .prepare(
      `INSERT INTO categories
         (parent_id, name, icon, sort_order, is_preset, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`
    )
    .run(parentId, name, icon, Number(sortRow.maxSort) + 1, now, now)

  const created = getCategoryById(db, Number(result.lastInsertRowid))
  if (!created) {
    throw new Error('创建分类失败')
  }
  return created
}

export function updateCategory(db: Db, input: UpdateCategoryInput): Category {
  if (!input || typeof input !== 'object') {
    throw new UserFacingError('分类数据不正确')
  }

  if (!Number.isInteger(input.id) || input.id <= 0) {
    throw new UserFacingError('分类不存在')
  }

  const existing = getCategoryById(db, input.id)
  if (!existing) {
    throw new UserFacingError('分类不存在')
  }
  if (existing.isPreset) {
    throw new UserFacingError('内置分类不能修改')
  }

  const name = normalizeName(input.name)
  const icon =
    existing.parentId === null
      ? normalizeIcon(input.icon, existing.icon)
      : existing.icon

  assertNoDuplicate(db, name, existing.parentId, existing.id)

  db.prepare(
    'UPDATE categories SET name = ?, icon = ?, updated_at = ? WHERE id = ?'
  ).run(name, icon, new Date().toISOString(), existing.id)

  const updated = getCategoryById(db, existing.id)
  if (!updated) {
    throw new Error('更新分类失败')
  }
  return updated
}

export function deleteCategory(db: Db, id: number): { id: number } {
  if (!Number.isInteger(id) || id <= 0) {
    throw new UserFacingError('分类不存在')
  }

  const existing = getCategoryById(db, id)
  if (!existing) {
    throw new UserFacingError('分类不存在')
  }
  if (existing.isPreset) {
    throw new UserFacingError('内置分类不能删除')
  }

  if (existing.parentId === null) {
    const child = db
      .prepare('SELECT COUNT(*) AS count FROM categories WHERE parent_id = ?')
      .get(id) as { count: number }

    if (child.count > 0) {
      throw new UserFacingError('请先删除它下面的二级分类')
    }
  }

  const used = db
    .prepare('SELECT COUNT(*) AS count FROM transactions WHERE category_id = ?')
    .get(id) as { count: number }

  if (used.count > 0) {
    throw new UserFacingError(
      `该分类下有 ${used.count} 笔记账，不能删除。请先把这些记录改到其他分类。`
    )
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  return { id }
}
