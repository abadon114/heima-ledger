import {
  MAX_AMOUNT_CENTS,
  MAX_NOTE_LENGTH,
  PAYMENT_METHODS,
  type PaymentMethod
} from '../../shared/constants'
import {
  getDaysElapsedInMonth,
  getMonthRange,
  getPreviousMonthKey,
  isFutureDate,
  isValidDateString,
  isValidMonthKey,
  todayString
} from '../../shared/date'
import type {
  CategoryShare,
  CreateTransactionInput,
  MonthOverview,
  TransactionFilters,
  TransactionListItem,
  TransactionListResult
} from '../../shared/types'
import { UserFacingError } from '../errors'
import type { Db } from './schema'

interface TransactionRow {
  id: number
  amountCents: number
  date: string
  note: string
  paymentMethod: string | null
  categoryId: number
  categoryName: string
  parentId: number
  parentName: string
  parentIcon: string
}

const SELECT_COLUMNS = `
  t.id              AS id,
  t.amount_cents    AS amountCents,
  t.date            AS date,
  t.note            AS note,
  t.payment_method  AS paymentMethod,
  t.category_id     AS categoryId,
  c.name            AS categoryName,
  p.id              AS parentId,
  p.name            AS parentName,
  p.icon            AS parentIcon
`

function mapTransaction(row: TransactionRow): TransactionListItem {
  return {
    ...row,
    paymentMethod: row.paymentMethod as PaymentMethod | null
  }
}

function getTransactionById(db: Db, id: number): TransactionListItem | null {
  const row = db
    .prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN categories p ON p.id = c.parent_id
       WHERE t.id = ?`
    )
    .get(id) as unknown as TransactionRow | undefined

  return row ? mapTransaction(row) : null
}

function validateTransactionInput(
  db: Db,
  input: CreateTransactionInput,
  today: string
): void {
  if (!input || typeof input !== 'object') {
    throw new UserFacingError('记账数据不正确')
  }

  if (
    !Number.isInteger(input.amountCents) ||
    input.amountCents <= 0 ||
    input.amountCents > MAX_AMOUNT_CENTS
  ) {
    throw new UserFacingError('金额必须在 0.01 到 9,999,999.99 元之间')
  }

  if (!Number.isInteger(input.categoryId)) {
    throw new UserFacingError('请选择二级分类')
  }

  if (typeof input.date !== 'string' || !isValidDateString(input.date)) {
    throw new UserFacingError('日期格式不正确')
  }

  if (isFutureDate(input.date, today)) {
    throw new UserFacingError('不能选择未来日期')
  }

  if (
    typeof input.note !== 'string' ||
    input.note.trim().length > MAX_NOTE_LENGTH
  ) {
    throw new UserFacingError('备注不能超过 100 个字')
  }

  if (
    input.paymentMethod !== null &&
    !(PAYMENT_METHODS as readonly string[]).includes(input.paymentMethod)
  ) {
    throw new UserFacingError('支付方式不正确')
  }

  const category = db
    .prepare('SELECT id, parent_id AS parentId FROM categories WHERE id = ?')
    .get(input.categoryId) as { id: number; parentId: number | null } | undefined

  if (!category || category.parentId === null) {
    throw new UserFacingError('请选择二级分类')
  }
}

export function createTransaction(
  db: Db,
  input: CreateTransactionInput,
  today: string = todayString()
): TransactionListItem {
  validateTransactionInput(db, input, today)

  const now = new Date().toISOString()
  const result = db
    .prepare(
      `INSERT INTO transactions
         (type, amount_cents, category_id, date, note, payment_method, created_at, updated_at)
       VALUES ('expense', ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.amountCents,
      input.categoryId,
      input.date,
      input.note.trim(),
      input.paymentMethod,
      now,
      now
    )

  const created = getTransactionById(db, Number(result.lastInsertRowid))
  if (!created) {
    throw new Error('创建流水失败')
  }
  return created
}

export function listRecentTransactions(db: Db, limit = 10): TransactionListItem[] {
  const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 50) : 10

  const rows = db
    .prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN categories p ON p.id = c.parent_id
       WHERE t.type = 'expense'
       ORDER BY t.date DESC, t.id DESC
       LIMIT ?`
    )
    .all(safeLimit) as unknown as TransactionRow[]

  return rows.map(mapTransaction)
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`)
}

export function updateTransaction(
  db: Db,
  id: number,
  input: CreateTransactionInput,
  today: string = todayString()
): TransactionListItem {
  if (!Number.isInteger(id) || id <= 0) {
    throw new UserFacingError('记录不存在')
  }

  validateTransactionInput(db, input, today)

  const existing = db
    .prepare('SELECT id FROM transactions WHERE id = ?')
    .get(id) as unknown as { id: number } | undefined

  if (!existing) {
    throw new UserFacingError('这笔记录不存在或已被删除')
  }

  const now = new Date().toISOString()
  db.prepare(
    `UPDATE transactions
     SET amount_cents = ?, category_id = ?, date = ?, note = ?, payment_method = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    input.amountCents,
    input.categoryId,
    input.date,
    input.note.trim(),
    input.paymentMethod,
    now,
    id
  )

  const updated = getTransactionById(db, id)
  if (!updated) {
    throw new Error('更新流水失败')
  }
  return updated
}

export function deleteTransaction(db: Db, id: number): { id: number } {
  if (!Number.isInteger(id) || id <= 0) {
    throw new UserFacingError('记录不存在')
  }

  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id)

  if (Number(result.changes) === 0) {
    throw new UserFacingError('这笔记录不存在或已被删除')
  }

  return { id }
}

export function listTransactions(
  db: Db,
  filters: TransactionFilters
): TransactionListResult {
  if (!filters || typeof filters !== 'object') {
    throw new UserFacingError('筛选条件不正确')
  }

  if (!isValidMonthKey(filters.month)) {
    throw new UserFacingError('月份格式不正确')
  }

  const { start, endExclusive } = getMonthRange(filters.month)
  const conditions = ["t.type = 'expense'", 't.date >= ?', 't.date < ?']
  const params: Array<string | number> = [start, endExclusive]

  if (filters.parentCategoryId !== null && filters.parentCategoryId !== undefined) {
    if (!Number.isInteger(filters.parentCategoryId) || filters.parentCategoryId <= 0) {
      throw new UserFacingError('分类筛选不正确')
    }
    conditions.push('p.id = ?')
    params.push(filters.parentCategoryId)
  }

  if (filters.paymentMethod !== null && filters.paymentMethod !== undefined) {
    if (!(PAYMENT_METHODS as readonly string[]).includes(filters.paymentMethod)) {
      throw new UserFacingError('支付方式筛选不正确')
    }
    conditions.push('t.payment_method = ?')
    params.push(filters.paymentMethod)
  }

  const keyword = typeof filters.keyword === 'string' ? filters.keyword.trim() : ''
  if (keyword.length > 50) {
    throw new UserFacingError('搜索关键词不能超过 50 个字')
  }
  if (keyword) {
    conditions.push("t.note LIKE ? ESCAPE '\\'")
    params.push(`%${escapeLike(keyword)}%`)
  }

  const rows = db
    .prepare(
      `SELECT ${SELECT_COLUMNS}
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN categories p ON p.id = c.parent_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY t.date DESC, t.id DESC`
    )
    .all(...params) as unknown as TransactionRow[]

  const items = rows.map(mapTransaction)

  return {
    items,
    count: items.length,
    totalCents: items.reduce((total, item) => total + item.amountCents, 0)
  }
}

export function getMonthOverview(
  db: Db,
  month: string,
  now: Date = new Date()
): MonthOverview {
  if (!isValidMonthKey(month)) {
    throw new UserFacingError('月份格式不正确')
  }

  const { start, endExclusive } = getMonthRange(month)

  const current = db
    .prepare(
      `SELECT COALESCE(SUM(amount_cents), 0) AS totalCents, COUNT(*) AS count
       FROM transactions
       WHERE type = 'expense' AND date >= ? AND date < ?`
    )
    .get(start, endExclusive) as { totalCents: number; count: number }

  const previousMonth = getPreviousMonthKey(month)
  const previousRange = getMonthRange(previousMonth)

  const previous = db
    .prepare(
      `SELECT COALESCE(SUM(amount_cents), 0) AS totalCents
       FROM transactions
       WHERE type = 'expense' AND date >= ? AND date < ?`
    )
    .get(previousRange.start, previousRange.endExclusive) as { totalCents: number }

  const categories = db
    .prepare(
      `SELECT p.id AS parentId, p.name AS name, p.icon AS icon,
              SUM(t.amount_cents) AS totalCents
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       JOIN categories p ON p.id = c.parent_id
       WHERE t.type = 'expense' AND t.date >= ? AND t.date < ?
       GROUP BY p.id, p.name, p.icon
       ORDER BY totalCents DESC, p.id ASC`
    )
    .all(start, endExclusive) as unknown as CategoryShare[]

  const daysElapsed = getDaysElapsedInMonth(month, now)

  return {
    month,
    totalCents: current.totalCents,
    count: current.count,
    previousTotalCents: previous.totalCents,
    dailyAverageCents:
      daysElapsed > 0 ? Math.round(current.totalCents / daysElapsed) : 0,
    categories
  }
}
