import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../src/main/db/schema'
import { seedCategories } from '../src/main/db/seed-categories'

describe('数据库结构与分类种子', () => {
  let db: DatabaseSync

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    runMigrations(db)
  })

  afterEach(() => {
    db.close()
  })

  it('创建三张核心表', () => {
    const tables = db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
         ORDER BY name`
      )
      .all() as unknown as Array<{ name: string }>

    expect(tables.map((table) => table.name)).toEqual(['categories', 'settings', 'transactions'])
  })

  it('数据库版本为 1', () => {
    const row = db
      .prepare('SELECT user_version AS version FROM pragma_user_version')
      .get() as { version: number }

    expect(row.version).toBe(1)
  })

  it('首次写入 10 大类、57 小类，重复执行不会重复写入', () => {
    seedCategories(db)
    seedCategories(db)

    const total = db.prepare('SELECT COUNT(*) AS count FROM categories').get() as {
      count: number
    }
    const roots = db
      .prepare('SELECT COUNT(*) AS count FROM categories WHERE parent_id IS NULL')
      .get() as { count: number }
    const children = db
      .prepare('SELECT COUNT(*) AS count FROM categories WHERE parent_id IS NOT NULL')
      .get() as { count: number }

    expect(total.count).toBe(67)
    expect(roots.count).toBe(10)
    expect(children.count).toBe(57)
  })

  it('外键约束会拒绝不存在的分类', () => {
    expect(() => {
      db.prepare(
        `INSERT INTO transactions (amount_cents, category_id, date, created_at, updated_at)
         VALUES (100, 999999, '2026-11-27', 'x', 'x')`
      ).run()
    }).toThrow()
  })

  it('可以写入关联二级分类的流水', () => {
    seedCategories(db)
    const child = db
      .prepare('SELECT id FROM categories WHERE parent_id IS NOT NULL LIMIT 1')
      .get() as { id: number }

    db.prepare(
      `INSERT INTO transactions (amount_cents, category_id, date, created_at, updated_at)
       VALUES (?, ?, '2026-11-27', 'x', 'x')`
    ).run(2550, child.id)

    const row = db
      .prepare('SELECT amount_cents AS amount FROM transactions LIMIT 1')
      .get() as { amount: number }

    expect(row.amount).toBe(2550)
  })
})
