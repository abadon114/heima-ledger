import { getMonthRange, isValidMonthKey } from '../../shared/date'
import type { ExportCsvInput } from '../../shared/types'
import { UserFacingError } from '../errors'
import type { Db } from './schema'

export interface ExportRow {
  date: string
  parentName: string
  categoryName: string
  amountCents: number
  paymentMethod: string | null
  note: string
}

export function queryExportRows(db: Db, input: ExportCsvInput): ExportRow[] {
  if (!input || typeof input !== 'object') {
    throw new UserFacingError('导出条件不正确')
  }

  const conditions = ["t.type = 'expense'"]
  const params: Array<string | number> = []

  if (input.scope === 'month') {
    if (typeof input.month !== 'string' || !isValidMonthKey(input.month)) {
      throw new UserFacingError('月份格式不正确')
    }
    const { start, endExclusive } = getMonthRange(input.month)
    conditions.push('t.date >= ?', 't.date < ?')
    params.push(start, endExclusive)
  } else if (input.scope !== 'all') {
    throw new UserFacingError('导出范围不正确')
  }

  return db
    .prepare(
      `SELECT t.date AS date, p.name AS parentName, c.name AS categoryName,
              t.amount_cents AS amountCents, t.payment_method AS paymentMethod,
              t.note AS note
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN categories p ON p.id = c.parent_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY t.date DESC, t.id DESC`
    )
    .all(...params) as unknown as ExportRow[]
}

/**
 * Excel 会把以 = + - @ 或制表符/换行开头的单元格当作公式执行。
 * 在字段前加一个英文单引号，让 Excel 按普通文字显示，避免备注被误算。
 */
const FORMULA_PREFIX = /^[=+\-@\t\r\n]/

function escapeCsvField(value: string): string {
  const safeValue = FORMULA_PREFIX.test(value) ? `'${value}` : value

  if (/[",\r\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`
  }
  return safeValue
}

export function buildCsv(rows: ExportRow[]): string {
  const lines = ['日期,一级分类,二级分类,金额(元),支付方式,备注']

  for (const row of rows) {
    lines.push(
      [
        escapeCsvField(row.date),
        escapeCsvField(row.parentName),
        escapeCsvField(row.categoryName),
        (row.amountCents / 100).toFixed(2),
        escapeCsvField(row.paymentMethod ?? ''),
        escapeCsvField(row.note)
      ].join(',')
    )
  }

  return `﻿${lines.join('\r\n')}\r\n`
}
