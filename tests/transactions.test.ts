import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../src/main/db/schema'
import { seedCategories } from '../src/main/db/seed-categories'
import {
  createTransaction,
  getMonthOverview,
  listRecentTransactions
} from '../src/main/db/transactions'
import { UserFacingError } from '../src/main/errors'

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

  if (!row) {
    throw new Error(`找不到分类：${parentName}/${childName}`)
  }
  return row.id
}

describe('流水读写与月度统计', () => {
  let db: DatabaseSync
  let lunchId: number
  let transportId: number
  let foodId: number

  const today = '2026-11-27'
  const now = new Date(2026, 10, 27)

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    runMigrations(db)
    seedCategories(db)

    lunchId = getCategoryId(db, '餐饮', '午餐')
    transportId = getCategoryId(db, '交通', '公交地铁')

    const food = db
      .prepare("SELECT id FROM categories WHERE name = '餐饮' AND parent_id IS NULL")
      .get() as unknown as { id: number }
    foodId = food.id
  })

  afterEach(() => {
    db.close()
  })

  function create(
    amountCents: number,
    date = today,
    categoryId = lunchId,
    note = ''
  ) {
    return createTransaction(
      db,
      { amountCents, categoryId, date, note, paymentMethod: '微信' },
      today
    )
  }

  it('创建流水并返回分类信息', () => {
    const created = create(2550, today, lunchId, '午饭')

    expect(created.amountCents).toBe(2550)
    expect(created.categoryName).toBe('午餐')
    expect(created.parentName).toBe('餐饮')
    expect(created.parentIcon).toBe('🍜')
    expect(created.paymentMethod).toBe('微信')
    expect(created.note).toBe('午饭')
  })

  it('月度总览只统计当月，并给出上月对比、日均和分类占比', () => {
    create(10000, '2026-11-27', lunchId)
    create(5000, '2026-11-01', transportId)
    create(3000, '2026-10-31', lunchId)

    const overview = getMonthOverview(db, '2026-11', now)

    expect(overview.totalCents).toBe(15000)
    expect(overview.count).toBe(2)
    expect(overview.previousTotalCents).toBe(3000)
    expect(overview.dailyAverageCents).toBe(Math.round(15000 / 27))
    expect(overview.categories).toHaveLength(2)
    expect(overview.categories[0].name).toBe('餐饮')
    expect(overview.categories[0].totalCents).toBe(10000)
    expect(overview.categories[1].name).toBe('交通')
    expect(overview.categories[1].totalCents).toBe(5000)
  })

  it('最近记录按日期从新到旧，并限制条数', () => {
    create(1000, '2026-11-20')
    create(2000, '2026-11-25')
    create(3000, '2026-11-22')

    const recent = listRecentTransactions(db, 2)

    expect(recent.map((item) => item.amountCents)).toEqual([2000, 3000])
  })

  it('金额、日期、分类、备注和支付方式都会被校验', () => {
    expect(() => create(0)).toThrow(UserFacingError)
    expect(() => create(-100)).toThrow(UserFacingError)
    expect(() => create(100, '2026-11-28')).toThrow('不能选择未来日期')
    expect(() => create(100, '2026-02-30')).toThrow('日期格式不正确')
    expect(() => create(100, today, foodId)).toThrow('请选择二级分类')

    expect(() =>
      createTransaction(
        db,
        {
          amountCents: 100,
          categoryId: lunchId,
          date: today,
          note: 'x'.repeat(101),
          paymentMethod: null
        },
        today
      )
    ).toThrow('备注不能超过 100 个字')

    expect(() =>
      createTransaction(
        db,
        {
          amountCents: 100,
          categoryId: lunchId,
          date: today,
          note: '',
          paymentMethod: '花呗' as never
        },
        today
      )
    ).toThrow('支付方式不正确')
  })

  it('备注按去掉首尾空格后的长度校验，并保存整理后的内容', () => {
    const note = `  ${'x'.repeat(100)}  `

    const created = createTransaction(
      db,
      {
        amountCents: 100,
        categoryId: lunchId,
        date: today,
        note,
        paymentMethod: null
      },
      today
    )

    expect(created.note).toBe('x'.repeat(100))
  })

  it('历史月份的日均按整月天数计算', () => {
    create(3100, '2026-10-15')

    const overview = getMonthOverview(db, '2026-10', now)

    expect(overview.dailyAverageCents).toBe(Math.round(3100 / 31))
  })
})
