import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PaymentMethod } from '../src/shared/constants'
import { runMigrations } from '../src/main/db/schema'
import { seedCategories } from '../src/main/db/seed-categories'
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction
} from '../src/main/db/transactions'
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

describe('流水列表、筛选、编辑与删除', () => {
  let db: DatabaseSync
  let foodParentId: number
  let lunchId: number
  let transportParentId: number
  let busId: number
  let shoppingParentId: number
  let dailyId: number

  const today = '2026-11-27'

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    runMigrations(db)
    seedCategories(db)

    foodParentId = getTopLevelId(db, '餐饮')
    lunchId = getCategoryId(db, '餐饮', '午餐')
    transportParentId = getTopLevelId(db, '交通')
    busId = getCategoryId(db, '交通', '公交地铁')
    shoppingParentId = getTopLevelId(db, '购物')
    dailyId = getCategoryId(db, '购物', '日用百货')
  })

  afterEach(() => {
    db.close()
  })

  function create(
    amountCents: number,
    date: string,
    categoryId: number,
    note: string,
    paymentMethod: PaymentMethod | null = '微信'
  ) {
    return createTransaction(
      db,
      { amountCents, categoryId, date, note, paymentMethod },
      today
    )
  }

  it('按月返回流水，按日期从新到旧，并计算合计', () => {
    create(10000, '2026-11-27', lunchId, '午饭')
    create(5000, '2026-11-26', busId, '地铁', '支付宝')
    create(3000, '2026-10-31', lunchId, '上月')

    const result = listTransactions(db, { month: '2026-11' })

    expect(result.count).toBe(2)
    expect(result.totalCents).toBe(15000)
    expect(result.items.map((item) => item.amountCents)).toEqual([10000, 5000])
  })

  it('支持按一级分类、支付方式和备注关键词筛选', () => {
    create(10000, '2026-11-27', lunchId, '午饭')
    create(5000, '2026-11-26', busId, '地铁', '支付宝')

    expect(
      listTransactions(db, { month: '2026-11', parentCategoryId: foodParentId })
        .items
    ).toHaveLength(1)
    expect(
      listTransactions(db, { month: '2026-11', parentCategoryId: transportParentId })
        .items[0].amountCents
    ).toBe(5000)

    expect(
      listTransactions(db, { month: '2026-11', paymentMethod: '支付宝' }).count
    ).toBe(1)

    expect(
      listTransactions(db, { month: '2026-11', keyword: '地铁' }).items[0].note
    ).toBe('地铁')

    const combined = listTransactions(db, {
      month: '2026-11',
      parentCategoryId: foodParentId,
      paymentMethod: '微信',
      keyword: '午饭'
    })
    expect(combined.count).toBe(1)
    expect(combined.totalCents).toBe(10000)
  })

  it('关键词中的 % 和 _ 按普通字符处理', () => {
    create(1000, '2026-11-25', dailyId, '完成100%')
    create(2000, '2026-11-24', dailyId, '完成100分')
    create(3000, '2026-11-23', dailyId, 'A_B')
    create(4000, '2026-11-22', dailyId, 'AXB')

    const percentResult = listTransactions(db, { month: '2026-11', keyword: '%' })
    expect(percentResult.count).toBe(1)
    expect(percentResult.items[0].note).toBe('完成100%')

    const underscoreResult = listTransactions(db, { month: '2026-11', keyword: '_' })
    expect(underscoreResult.count).toBe(1)
    expect(underscoreResult.items[0].note).toBe('A_B')
  })

  it('没有匹配结果时返回空列表', () => {
    create(10000, '2026-11-27', lunchId, '午饭')

    const result = listTransactions(db, {
      month: '2026-11',
      parentCategoryId: shoppingParentId
    })

    expect(result.count).toBe(0)
    expect(result.totalCents).toBe(0)
    expect(result.items).toEqual([])
  })

  it('拒绝非法的筛选条件', () => {
    expect(() => listTransactions(db, { month: '2026-13' })).toThrow(UserFacingError)
    expect(() =>
      listTransactions(db, {
        month: '2026-11',
        paymentMethod: '花呗' as never
      })
    ).toThrow(UserFacingError)
    expect(() =>
      listTransactions(db, { month: '2026-11', parentCategoryId: 0 })
    ).toThrow(UserFacingError)
    expect(() =>
      listTransactions(db, {
        month: '2026-11',
        keyword: 'x'.repeat(51)
      })
    ).toThrow(UserFacingError)
  })

  it('编辑流水后返回更新结果，并出现在列表中', () => {
    const created = create(10000, '2026-11-27', lunchId, '午饭')

    const updated = updateTransaction(
      db,
      created.id,
      {
        amountCents: 8000,
        categoryId: busId,
        date: '2026-11-25',
        note: '改坐地铁',
        paymentMethod: '现金'
      },
      today
    )

    expect(updated.amountCents).toBe(8000)
    expect(updated.categoryName).toBe('公交地铁')
    expect(updated.parentName).toBe('交通')
    expect(updated.date).toBe('2026-11-25')
    expect(updated.note).toBe('改坐地铁')
    expect(updated.paymentMethod).toBe('现金')

    const result = listTransactions(db, { month: '2026-11' })
    expect(result.count).toBe(1)
    expect(result.items[0].amountCents).toBe(8000)
  })

  it('编辑时同样校验金额、日期和分类', () => {
    const created = create(10000, '2026-11-27', lunchId, '午饭')

    expect(() =>
      updateTransaction(
        db,
        created.id,
        {
          amountCents: 0,
          categoryId: lunchId,
          date: today,
          note: '',
          paymentMethod: null
        },
        today
      )
    ).toThrow(UserFacingError)

    expect(() =>
      updateTransaction(
        db,
        created.id,
        {
          amountCents: 100,
          categoryId: lunchId,
          date: '2026-11-28',
          note: '',
          paymentMethod: null
        },
        today
      )
    ).toThrow('不能选择未来日期')

    expect(() =>
      updateTransaction(
        db,
        created.id,
        {
          amountCents: 100,
          categoryId: foodParentId,
          date: today,
          note: '',
          paymentMethod: null
        },
        today
      )
    ).toThrow('请选择二级分类')

    expect(() =>
      updateTransaction(
        db,
        999999,
        {
          amountCents: 100,
          categoryId: lunchId,
          date: today,
          note: '',
          paymentMethod: null
        },
        today
      )
    ).toThrow('这笔记录不存在或已被删除')
  })

  it('删除流水后列表不再包含它，重复删除会报错', () => {
    const created = create(10000, '2026-11-27', lunchId, '午饭')

    expect(deleteTransaction(db, created.id)).toEqual({ id: created.id })
    expect(listTransactions(db, { month: '2026-11' }).count).toBe(0)
    expect(() => deleteTransaction(db, created.id)).toThrow(
      '这笔记录不存在或已被删除'
    )
  })
})
