import { currentMonthKey, shiftMonthKey } from '@shared/date'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { formatMonthKeyLabel, formatMonthLabel } from '../lib/date'

interface PageHeaderProps {
  title: string
  description?: string
  showMonth?: boolean
  month?: string
  onMonthChange?: (month: string) => void
  onAdd?: () => void
}

export function PageHeader({
  title,
  description,
  showMonth = false,
  month,
  onMonthChange,
  onAdd
}: PageHeaderProps) {
  const todayMonth = currentMonthKey()
  const resolvedMonth = month ?? todayMonth
  const canGoNext = resolvedMonth < todayMonth
  const showReset = Boolean(onMonthChange) && resolvedMonth !== todayMonth

  return (
    <div className="mb-6 flex items-start justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
        {showMonth &&
          (onMonthChange ? (
            <div className="flex h-10 items-center gap-1 rounded-[10px] border border-line bg-surface px-1">
              <button
                type="button"
                aria-label="上个月"
                onClick={() => onMonthChange(shiftMonthKey(resolvedMonth, -1))}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="min-w-[104px] text-center text-sm text-ink">
                {formatMonthKeyLabel(resolvedMonth)}
              </span>

              <button
                type="button"
                aria-label="下个月"
                disabled={!canGoNext}
                onClick={() => {
                  if (canGoNext) {
                    onMonthChange(shiftMonthKey(resolvedMonth, 1))
                  }
                }}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm text-muted">
              <CalendarDays className="h-4 w-4" />
              <span>{formatMonthLabel()}</span>
            </div>
          ))}

        {showReset && (
          <button
            type="button"
            onClick={() => onMonthChange?.(todayMonth)}
            className="text-xs text-muted underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
          >
            回到本月
          </button>
        )}

        {onAdd && (
          <button type="button" className="btn-primary" onClick={onAdd}>
            <Plus className="h-4 w-4" />
            记一笔
          </button>
        )}
      </div>
    </div>
  )
}
