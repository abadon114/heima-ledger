import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildCsv, queryExportRows, type ExportRow } from '../src/main/db/export'
import { runMigrations } from '../src/main/db/schema'
import { seedCategories } from '../src/main/db/seed-categories'
import { createTransaction } from '../src/main/db/transactions'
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
  if (!row) throw new Error(`找不到分类：${parentName}/${childName}`)
  return row.id
}

describe('CSV 导出', () => {
  let db: DatabaseSync
  let lunchId: number
  let busId: number

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    runMigrations(db)
    seedCategories(db)
    lunchId = getCategoryId(db, '餐饮', '午餐')
    busId = getCategoryId(db, '交通', '公交地铁')
  })

  afterEach(() => {
    db.close()
  })

  function create(
    amountCents: number,
    date: string,
    categoryId: number,
    note: string,
    paymentMethod: '微信' | '支付宝' | null = '微信'
  ) {
    return createTransaction(
      db,
      { amountCents, categoryId, date, note, paymentMethod },
      '2026-11-28'
    )
  }

  it('查询全部流水并按日期从新到旧返回导出字段', () => {
    create(2550, '2026-11-27', lunchId, '午饭')
    create(600, '2026-11-26', busId, '地铁', '支付宝')

    const rows = queryExportRows(db, { scope: 'all' })

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      date: '2026-11-27',
      parentName: '餐饮',
      categoryName: '午餐',
      amountCents: 2550,
      paymentMethod: '微信',
      note: '午饭'
    })
    expect(rows[1].date).toBe('2026-11-26')
  })

  it('按月导出只包含当月记录', () => {
    create(2550, '2026-11-27', lunchId, '午饭')
    create(1234, '2026-10-31', busId, '上月')

    const rows = queryExportRows(db, { scope: 'month', month: '2026-11' })

    expect(rows).toHaveLength(1)
    expect(rows[0].date).toBe('2026-11-27')
  })

  it('拒绝非法的导出条件', () => {
    expect(() => queryExportRows(db, { scope: 'month' })).toThrow(UserFacingError)
    expect(() =>
      queryExportRows(db, { scope: 'month', month: '2026-13' })
    ).toThrow(UserFacingError)
    expect(() => queryExportRows(db, { scope: 'invalid' as never })).toThrow(
      UserFacingError
    )
  })

  it('生成带 BOM、CRLF 和字段转义的 CSV', () => {
    const rows: ExportRow[] = [
      {
        date: '2026-11-27',
        parentName: '餐饮',
        categoryName: '午餐',
        amountCents: 2550,
        paymentMethod: null,
        note: '和同事,吃"午饭"\n第二行'
      }
    ]

    const csv = buildCsv(rows)

    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toContain('日期,一级分类,二级分类,金额(元),支付方式,备注\r\n')
    expect(csv).toContain('2026-11-27,餐饮,午餐,25.50,,')
    expect(csv).toContain('"和同事,吃""午饭""\n第二行"')
    expect(csv.endsWith('\r\n')).toBe(true)
  })

  it('给可能被 Excel 当作公式的字段加单引号', () => {
    const rows: ExportRow[] = [
      {
        date: '2026-11-27',
        parentName: '=餐饮',
        categoryName: '@午餐',
        amountCents: 100,
        paymentMethod: '微信',
        note: '-1+2'
      }
    ]

    const csv = buildCsv(rows)

    expect(csv).toContain("'=餐饮,'@午餐,1.00,微信,'-1+2")
  })
})
