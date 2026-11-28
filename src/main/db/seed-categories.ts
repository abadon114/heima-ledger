import { PRESET_CATEGORIES } from '../../shared/preset-categories'
import { withTransaction, type Db } from './schema'

export function seedCategories(db: Db): void {
  const existing = db
    .prepare('SELECT COUNT(*) AS count FROM categories WHERE is_preset = 1')
    .get() as { count: number }

  if (existing.count > 0) return

  const now = new Date().toISOString()
  const insert = db.prepare(`
    INSERT INTO categories (parent_id, name, icon, sort_order, is_preset, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `)

  withTransaction(db, () => {
    PRESET_CATEGORIES.forEach((group, groupIndex) => {
      const parent = insert.run(null, group.name, group.icon, groupIndex + 1, now, now)
      const parentId = Number(parent.lastInsertRowid)

      group.children.forEach((childName, childIndex) => {
        insert.run(parentId, childName, '', childIndex + 1, now, now)
      })
    })
  })
}
