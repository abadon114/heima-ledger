import { getDaysElapsedInMonth, pad2 } from '@shared/date'
import type { TransactionListItem } from '@shared/types'

export interface CategoryChildStat {
  categoryId: number
  name: string
  totalCents: number
}

export interface CategoryGroupStat {
  parentId: number
  name: string
  icon: string
  totalCents: number
  children: CategoryChildStat[]
}

export interface DailyStat {
  day: number
  date: string
  totalCents: number
}

export interface MonthTotalStat {
  month: string
  totalCents: number
}

export interface MonthStats {
  month: string
  totalCents: number
  count: number
  dailyAverageCents: number
  largestTransaction: TransactionListItem | null
  categories: CategoryGroupStat[]
  daily: DailyStat[]
  lastSixMonths: MonthTotalStat[]
}

/**
 * 统计页的聚合逻辑。
 * 复用 M4 的流水查询结果，在渲染层计算月度总览、分类明细和每日趋势；
 * 数据量明显增长时可以把这里下推到 SQL。
 */
export function buildMonthStats(
  month: string,
  transactions: TransactionListItem[],
  lastSixMonths: MonthTotalStat[],
  now: Date = new Date()
): MonthStats {
  const totalCents = transactions.reduce((total, item) => total + item.amountCents, 0)
  const count = transactions.length
  const daysElapsed = getDaysElapsedInMonth(month, now)
  const dailyAverageCents =
    daysElapsed > 0 ? Math.round(totalCents / daysElapsed) : 0

  const largestTransaction = transactions.reduce<TransactionListItem | null>(
    (largest, item) =>
      largest === null || item.amountCents > largest.amountCents ? item : largest,
    null
  )

  const parentMap = new Map<number, CategoryGroupStat>()
  const childMaps = new Map<number, Map<number, CategoryChildStat>>()

  for (const item of transactions) {
    let parent = parentMap.get(item.parentId)
    if (!parent) {
      parent = {
        parentId: item.parentId,
        name: item.parentName,
        icon: item.parentIcon,
        totalCents: 0,
        children: []
      }
      parentMap.set(item.parentId, parent)
      childMaps.set(item.parentId, new Map())
    }

    parent.totalCents += item.amountCents

    const childMap = childMaps.get(item.parentId)!
    const child = childMap.get(item.categoryId)
    if (child) {
      child.totalCents += item.amountCents
    } else {
      childMap.set(item.categoryId, {
        categoryId: item.categoryId,
        name: item.categoryName,
        totalCents: item.amountCents
      })
    }
  }

  const categories = [...parentMap.values()]
    .map((parent) => ({
      ...parent,
      children: [...(childMaps.get(parent.parentId)?.values() ?? [])].sort(
        (a, b) => b.totalCents - a.totalCents || a.categoryId - b.categoryId
      )
    }))
    .sort((a, b) => b.totalCents - a.totalCents || a.parentId - b.parentId)

  const dailyTotals = new Map<string, number>()
  for (const item of transactions) {
    dailyTotals.set(item.date, (dailyTotals.get(item.date) ?? 0) + item.amountCents)
  }

  const daysToShow = getDaysElapsedInMonth(month, now)
  const daily: DailyStat[] = []
  for (let day = 1; day <= daysToShow; day += 1) {
    const date = `${month}-${pad2(day)}`
    daily.push({ day, date, totalCents: dailyTotals.get(date) ?? 0 })
  }

  return {
    month,
    totalCents,
    count,
    dailyAverageCents,
    largestTransaction,
    categories,
    daily,
    lastSixMonths
  }
}
