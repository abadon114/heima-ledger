import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createCategory,
  deleteCategory,
  listCategoryTree,
  updateCategory
} from '../src/main/db/categories'
import { runMigrations } from '../src/main/db/schema'
import { seedCategories } from '../src/main/db/seed-categories'
import { createTransaction } from '../src/main/db/transactions'
import { UserFacingError } from '../src/main/errors'

function getTopLevelId(db: DatabaseSync, name: string): number {
  const row = db
    .prepare('SELECT id FROM categories WHERE name = ? AND parent_id IS NULL')
    .get(name) as unknown as { id: number } | undefined
  if (!row) throw new Error(`找不到一级分类：${name}`)
  return row.id
}

function getCategoryId(
  db: DatabaseSync,
  parentName: string,
  childName: string
): number {
  const row = db
    .prepare(
      `SELECT c.id AS id
       FROM categories c
       JOIN categories p ON p.id = c.parent_id
       WHERE p.name = ? AND c.name = ?`
    )
    .get(parentName, childName) as unknown as { id: number } | undefined
  if (!row) throw new Error(`找不到分类：${parentName}/${childName}`)
  return row.id
}

describe('自定义分类管理', () => {
  let db: DatabaseSync
  let foodId: number
  let lunchId: number

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    runMigrations(db)
    seedCategories(db)
    foodId = getTopLevelId(db, '餐饮')
    lunchId = getCategoryId(db, '餐饮', '午餐')
  })

  afterEach(() => {
    db.close()
  })

  it('可以新增自定义一级分类，并出现在分类树中', () => {
    const created = createCategory(db, {
      name: '咖啡',
      icon: '☕',
      parentId: null
    })

    expect(created.isPreset).toBe(false)
    expect(created.parentId).toBeNull()
    expect(created.icon).toBe('☕')

    const tree = listCategoryTree(db)
    const group = tree.find((item) => item.id === created.id)
    expect(group?.name).toBe('咖啡')
    expect(group?.children).toEqual([])
  })

  it('可以在一级分类下新增自定义小类', () => {
    const created = createCategory(db, {
      name: '下午茶',
      icon: '',
      parentId: foodId
    })

    expect(created.parentId).toBe(foodId)
    expect(created.isPreset).toBe(false)

    const tree = listCategoryTree(db)
    const food = tree.find((item) => item.id === foodId)
    expect(food?.children.some((child) => child.id === created.id)).toBe(true)
  })

  it('拒绝空名称、超长名称、重复名称和无效上级分类', () => {
    expect(() =>
      createCategory(db, { name: '   ', icon: '', parentId: null })
    ).toThrow(UserFacingError)

    expect(() =>
      createCategory(db, {
        name: '一二三四五六七八九十十',
        icon: '',
        parentId: null
      })
    ).toThrow('分类名称不能超过 10 个字')

    expect(() =>
      createCategory(db, { name: '餐饮', icon: '🍜', parentId: null })
    ).toThrow('同一层级下已有同名分类')

    expect(() =>
      createCategory(db, { name: '午餐', icon: '', parentId: foodId })
    ).toThrow('同一层级下已有同名分类')

    expect(() =>
      createCategory(db, { name: '子分类', icon: '', parentId: lunchId })
    ).toThrow('只能在第一级分类下新增小类')

    expect(() =>
      createCategory(db, { name: '孤儿', icon: '', parentId: 999999 })
    ).toThrow('上级分类不存在')
  })

  it('可以编辑自定义分类，内置分类不可修改', () => {
    const created = createCategory(db, {
      name: '咖啡',
      icon: '☕',
      parentId: null
    })

    const updated = updateCategory(db, {
      id: created.id,
      name: '饮品',
      icon: '🥤'
    })

    expect(updated.name).toBe('饮品')
    expect(updated.icon).toBe('🥤')

    expect(() =>
      updateCategory(db, { id: foodId, name: '新餐饮', icon: '🍜' })
    ).toThrow('内置分类不能修改')

    const another = createCategory(db, {
      name: '另一个',
      icon: '📌',
      parentId: null
    })
    expect(() =>
      updateCategory(db, {
        id: another.id,
        name: '饮品',
        icon: '📌'
      })
    ).toThrow('同一层级下已有同名分类')
  })

  it('可以删除未使用的自定义小类', () => {
    const created = createCategory(db, {
      name: '下午茶',
      icon: '',
      parentId: foodId
    })

    expect(deleteCategory(db, created.id)).toEqual({ id: created.id })
    const tree = listCategoryTree(db)
    const food = tree.find((item) => item.id === foodId)
    expect(food?.children.some((child) => child.id === created.id)).toBe(false)
  })

  it('有子分类的自定义大类不能直接删除', () => {
    const top = createCategory(db, {
      name: '咖啡',
      icon: '☕',
      parentId: null
    })
    const child = createCategory(db, {
      name: '拿铁',
      icon: '',
      parentId: top.id
    })

    expect(() => deleteCategory(db, top.id)).toThrow(
      '请先删除它下面的二级分类'
    )

    deleteCategory(db, child.id)
    expect(deleteCategory(db, top.id)).toEqual({ id: top.id })
  })

  it('被记账使用的自定义分类不能删除', () => {
    const custom = createCategory(db, {
      name: '下午茶',
      icon: '',
      parentId: foodId
    })

    createTransaction(
      db,
      {
        amountCents: 1000,
        categoryId: custom.id,
        date: '2026-11-27',
        note: '',
        paymentMethod: null
      },
      '2026-11-28'
    )

    expect(() => deleteCategory(db, custom.id)).toThrow(
      '该分类下有 1 笔记账'
    )
  })

  it('内置分类不能删除', () => {
    expect(() => deleteCategory(db, lunchId)).toThrow('内置分类不能删除')
  })
})
