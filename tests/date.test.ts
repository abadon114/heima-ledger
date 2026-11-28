import { describe, expect, it } from 'vitest'
import {
  currentMonthKey,
  getDaysElapsedInMonth,
  getDaysInMonth,
  getMonthRange,
  getPreviousMonthKey,
  isFutureDate,
  isValidDateString,
  isValidMonthKey,
  shiftMonthKey,
  toDateString
} from '../src/shared/date'

describe('日期工具', () => {
  it('按本地日期格式化，不产生时区偏移', () => {
    expect(toDateString(new Date(2026, 10, 27))).toBe('2026-11-27')
    expect(currentMonthKey(new Date(2026, 10, 27))).toBe('2026-11')
  })

  it('校验日期和月份格式', () => {
    expect(isValidDateString('2026-11-27')).toBe(true)
    expect(isValidDateString('2026-02-30')).toBe(false)
    expect(isValidDateString('2026-1-01')).toBe(false)
    expect(isValidMonthKey('2026-11')).toBe(true)
    expect(isValidMonthKey('2026-13')).toBe(false)
  })

  it('计算月份范围，跨年也正确', () => {
    expect(getMonthRange('2026-11')).toEqual({
      start: '2026-11-01',
      endExclusive: '2026-12-01'
    })
    expect(getMonthRange('2026-12')).toEqual({
      start: '2026-12-01',
      endExclusive: '2027-01-01'
    })
  })

  it('计算上月，跨年也正确', () => {
    expect(getPreviousMonthKey('2026-11')).toBe('2026-10')
    expect(getPreviousMonthKey('2026-01')).toBe('2025-12')
  })

  it('前后切换月份，跨年也正确', () => {
    expect(shiftMonthKey('2026-11', 1)).toBe('2026-12')
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01')
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12')
  })

  it('计算每月天数，包含闰年', () => {
    expect(getDaysInMonth('2026-02')).toBe(28)
    expect(getDaysInMonth('2024-02')).toBe(29)
    expect(getDaysInMonth('2026-11')).toBe(30)
  })

  it('计算日均使用的天数', () => {
    const now = new Date(2026, 10, 27)
    expect(getDaysElapsedInMonth('2026-11', now)).toBe(27)
    expect(getDaysElapsedInMonth('2026-10', now)).toBe(31)
    expect(getDaysElapsedInMonth('2026-12', now)).toBe(0)
  })

  it('判断未来日期', () => {
    expect(isFutureDate('2026-11-28', '2026-11-27')).toBe(true)
    expect(isFutureDate('2026-11-27', '2026-11-27')).toBe(false)
    expect(isFutureDate('2026-11-26', '2026-11-27')).toBe(false)
  })
})
