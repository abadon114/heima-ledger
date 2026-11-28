export function formatMonthLabel(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long'
  }).format(date)
}

/** 把 YYYY-MM-DD 显示为「11月27日」。 */
export function formatShortDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric'
  }).format(date)
}

/** 显示星期几，例如「周四」。 */
export function formatWeekday(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  return new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(date)
}

export function formatDateHeading(dateString: string): string {
  return `${formatShortDate(dateString)} ${formatWeekday(dateString)}`
}

/** 把 YYYY-MM 显示为「2026年11月」。 */
export function formatMonthKeyLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year, monthNumber - 1, 1)

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long'
  }).format(date)
}
