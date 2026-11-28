/**
 * 把以「分」为单位的整数格式化为人民币金额。
 * 例：2550 -> ¥25.50；1234567 -> ¥12,345.67。
 */
export function formatYuan(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(Math.round(cents))
  const yuan = Math.floor(absolute / 100)
  const fen = absolute % 100
  return `${sign}¥${yuan.toLocaleString('zh-CN')}.${String(fen).padStart(2, '0')}`
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`
}

/** 把用户输入的元字符串解析为分；格式不合法时返回 null。 */
export function parseYuanToCents(value: string): number | null {
  const trimmed = value.trim()
  if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(trimmed)) {
    return null
  }

  const [yuanPart, fenPart = ''] = trimmed.split('.')
  const cents = Number(yuanPart) * 100 + Number(fenPart.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

/** 输入框实时清洗：只保留数字和一个小数点，最多两位小数、七位整数。 */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '')
  const [integerPart = '', ...rest] = cleaned.split('.')
  const hasDecimalPoint = cleaned.includes('.')
  const integer = integerPart.replace(/^0+(?=\d)/, '').slice(0, 7)
  const decimals = rest.join('').slice(0, 2)

  if (hasDecimalPoint) {
    return `${integer || '0'}.${decimals}`
  }
  return integer
}
