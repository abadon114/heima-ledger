import type { TransactionListItem } from '../src/shared/types'
import { describe, expect, it } from 'vitest'
import { buildMonthStats } from '../src/renderer/src/lib/stats'

function transaction(
  overrides: Partial<TransactionListItem>
): TransactionListItem {
  return {
    id: 1,
    amountCents: 1000,
    date: '2026-11-27',
    note: '',
    paymentMethod: null,
    categoryId: 11,
    categoryName: '午餐',
    parentId: 1,
    parentName: '餐饮',
    parentIcon: '🍜',
    ...overrides
  }
}

const LAST_SIX_MONTHS = [
  { month: '2026-06', totalCents: 0 },
  { month: '2026-07', totalCents: 0 },
  { month: '2026-08', totalCents: 0 },
  { month: '2026-09', totalCents: 0 },
  { month: '2026-10', totalCents: 0 },
  { month: '2026-11', totalCents: 29812 }
]

describe('统计页数据聚合', () => {
  it('计算月度总览、分类明细、每日趋势和最大单笔', () => {
    const items = [
      transaction({
        id: 1,
        amountCents: 10000,
        date: '2026-11-27',
        categoryId: 11,
        categoryName: '午餐',
        parentId: 1,
        parentName: '餐饮',
        parentIcon: '🍜'
      }),
      transaction({
        id: 2,
        amountCents: 2500,
        date: '2026-11-27',
        categoryId: 12,
        categoryName: '晚餐',
        parentId: 1,
        parentName: '餐饮',
        parentIcon: '🍜'
      }),
      transaction({
        id: 3,
        amountCents: 5000,
        date: '2026-11-26',
        categoryId: 21,
        categoryName: '公交地铁',
        parentId: 2,
        parentName: '交通',
        parentIcon: '🚇'
      }),
      transaction({
        id: 4,
        amountCents: 12312,
        date: '2026-11-25',
        categoryId: 31,
        categoryName: '日用百货',
        parentId: 3,
        parentName: '购物',
        parentIcon: '🛍️'
      })
    ]

    const stats = buildMonthStats(
      '2026-11',
      items,
      LAST_SIX_MONTHS,
      new Date(2026, 10, 28)
    )

    expect(stats.totalCents).toBe(29812)
    expect(stats.count).toBe(4)
    expect(stats.dailyAverageCents).toBe(Math.round(29812 / 28))
    expect(stats.largestTransaction?.id).toBe(4)

    expect(stats.categories.map((category) => category.name)).toEqual([
      '餐饮',
      '购物',
      '交通'
    ])
    expect(stats.categories[0].totalCents).toBe(12500)
    expect(stats.categories[0].children).toEqual([
      { categoryId: 11, name: '午餐', totalCents: 10000 },
      { categoryId: 12, name: '晚餐', totalCents: 2500 }
    ])

    expect(stats.daily).toHaveLength(28)
    expect(stats.daily[26]).toMatchObject({ day: 27, totalCents: 12500 })
    expect(stats.daily[25]).toMatchObject({ day: 26, totalCents: 5000 })
    expect(stats.daily[24]).toMatchObject({ day: 25, totalCents: 12312 })
    expect(stats.daily[0]).toMatchObject({ day: 1, totalCents: 0 })
    expect(stats.lastSixMonths).toEqual(LAST_SIX_MONTHS)
  })

  it('历史月份按整月天数计算日均，并返回整月每日趋势', () => {
    const items = [
      transaction({ id: 1, amountCents: 2000, date: '2026-10-15' }),
      transaction({ id: 2, amountCents: 1100, date: '2026-10-31' })
    ]

    const stats = buildMonthStats(
      '2026-10',
      items,
      LAST_SIX_MONTHS,
      new Date(2026, 10, 28)
    )

    expect(stats.totalCents).toBe(3100)
    expect(stats.dailyAverageCents).toBe(Math.round(3100 / 31))
    expect(stats.daily).toHaveLength(31)
    expect(stats.daily[14].totalCents).toBe(2000)
    expect(stats.daily[30].totalCents).toBe(1100)
  })

  it('没有记录时返回零值和空分类', () => {
    const stats = buildMonthStats(
      '2026-11',
      [],
      LAST_SIX_MONTHS,
      new Date(2026, 10, 28)
    )

    expect(stats.totalCents).toBe(0)
    expect(stats.count).toBe(0)
    expect(stats.dailyAverageCents).toBe(0)
    expect(stats.largestTransaction).toBeNull()
    expect(stats.categories).toEqual([])
    expect(stats.daily).toHaveLength(28)
    expect(stats.daily.every((day) => day.totalCents === 0)).toBe(true)
  })

  it('当前月每日趋势只展示到今天', () => {
    const stats = buildMonthStats(
      '2026-11',
      [],
      LAST_SIX_MONTHS,
      new Date(2026, 10, 15)
    )

    expect(stats.daily).toHaveLength(15)
    expect(stats.daily[14].day).toBe(15)
  })
})
