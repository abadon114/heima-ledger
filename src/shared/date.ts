export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** 按本地时区格式化为 YYYY-MM-DD，避免 UTC 偏移导致日期差一天。 */
export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayString(now: Date = new Date()): string {
  return toDateString(now)
}

export function currentMonthKey(now: Date = new Date()): string {
  return todayString(now).slice(0, 7)
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

export function isValidMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function isFutureDate(value: string, today: string = todayString()): boolean {
  return value > today
}

export function getMonthRange(month: string): { start: string; endExclusive: string } {
  if (!isValidMonthKey(month)) {
    throw new Error('月份格式不正确')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const nextMonth = new Date(year, monthNumber, 1)

  return {
    start: `${month}-01`,
    endExclusive: `${nextMonth.getFullYear()}-${pad2(nextMonth.getMonth() + 1)}-01`
  }
}

export function getPreviousMonthKey(month: string): string {
  if (!isValidMonthKey(month)) {
    throw new Error('月份格式不正确')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const previousMonth = new Date(year, monthNumber - 2, 1)

  return `${previousMonth.getFullYear()}-${pad2(previousMonth.getMonth() + 1)}`
}

export function shiftMonthKey(month: string, delta: number): string {
  if (!isValidMonthKey(month)) {
    throw new Error('月份格式不正确')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const shifted = new Date(year, monthNumber - 1 + delta, 1)

  return `${shifted.getFullYear()}-${pad2(shifted.getMonth() + 1)}`
}

export function getDaysInMonth(month: string): number {
  if (!isValidMonthKey(month)) {
    throw new Error('月份格式不正确')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(year, monthNumber, 0).getDate()
}

/** 计算日均支出时使用的天数：当前月按已过天数，历史月按整月，未来月为 0。 */
export function getDaysElapsedInMonth(month: string, now: Date = new Date()): number {
  const currentMonth = currentMonthKey(now)

  if (month === currentMonth) {
    return Math.min(now.getDate(), getDaysInMonth(month))
  }

  if (month < currentMonth) {
    return getDaysInMonth(month)
  }

  return 0
}
