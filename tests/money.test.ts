import { describe, expect, it } from 'vitest'
import {
  formatYuan,
  parseYuanToCents,
  sanitizeAmountInput
} from '../src/renderer/src/lib/format'

describe('金额工具', () => {
  it('把人民币字符串解析为分', () => {
    expect(parseYuanToCents('25')).toBe(2500)
    expect(parseYuanToCents('25.5')).toBe(2550)
    expect(parseYuanToCents('0.01')).toBe(1)
    expect(parseYuanToCents('0')).toBe(0)
    expect(parseYuanToCents('1.234')).toBeNull()
    expect(parseYuanToCents('abc')).toBeNull()
    expect(parseYuanToCents('1.')).toBeNull()
    expect(parseYuanToCents('')).toBeNull()
  })

  it('实时清洗金额输入', () => {
    expect(sanitizeAmountInput('12.345')).toBe('12.34')
    expect(sanitizeAmountInput('0012')).toBe('12')
    expect(sanitizeAmountInput('.5')).toBe('0.5')
    expect(sanitizeAmountInput('1.2.3')).toBe('1.23')
    expect(sanitizeAmountInput('123456789')).toBe('1234567')
    expect(sanitizeAmountInput('12a3')).toBe('123')
  })

  it('格式化人民币金额', () => {
    expect(formatYuan(2550)).toBe('¥25.50')
    expect(formatYuan(1234567)).toBe('¥12,345.67')
    expect(formatYuan(-100)).toBe('-¥1.00')
  })
})
