import { currentMonthKey } from '@shared/date'
import type { CategoryShare, MonthOverview, TransactionListItem } from '@shared/types'
import { PieChart, Plus, ReceiptText, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { PageContainer } from '../components/PageContainer'
import { PageHeader } from '../components/PageHeader'
import { formatShortDate } from '../lib/date'
import { formatYuan } from '../lib/format'

interface HomePageProps {
  onAdd: () => void
  onEdit: (transaction: TransactionListItem) => void
  refreshKey: number
}

interface Comparison {
  label: string
  className: string
}

function getComparison(overview: MonthOverview): Comparison {
  if (overview.previousTotalCents <= 0) {
    return overview.totalCents > 0
      ? { label: '上月无记录', className: 'bg-accent-soft text-ink' }
      : { label: '较上月 —', className: 'bg-accent-soft text-ink' }
  }

  const ratio =
    (overview.totalCents - overview.previousTotalCents) / overview.previousTotalCents

  if (Math.abs(ratio) < 0.0005) {
    return { label: '与上月持平', className: 'bg-accent-soft text-ink' }
  }

  const up = ratio > 0
  return {
    label: `较上月 ${up ? '↑' : '↓'} ${(Math.abs(ratio) * 100).toFixed(1)}%`,
    className: up ? 'bg-[#FBEAEA] text-danger' : 'bg-[#EAF6EF] text-success'
  }
}

function buildCategoryEntries(categories: CategoryShare[]): CategoryShare[] {
  const top = categories.slice(0, 5)
  const rest = categories.slice(5)

  if (rest.length === 0) return top

  return [
    ...top,
    {
      parentId: -1,
      name: '其他分类',
      icon: '…',
      totalCents: rest.reduce((sum, item) => sum + item.totalCents, 0)
    }
  ]
}

export function HomePage({ onAdd, onEdit, refreshKey }: HomePageProps) {
  const [overview, setOverview] = useState<MonthOverview | null>(null)
  const [recent, setRecent] = useState<TransactionListItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)

    const api = window.api
    if (!api) {
      setError('应用初始化失败，请重启后再试')
      return
    }

    const statsApi = api.stats
    const transactionsApi = api.transactions
    if (!statsApi || !transactionsApi) {
      setError('应用正在更新，请重启后再试')
      return
    }

    const month = currentMonthKey()

    Promise.all([statsApi.monthOverview(month), transactionsApi.recent(10)])
      .then(([overviewResult, recentResult]) => {
        if (cancelled) return

        if (!overviewResult.ok) {
          setError(overviewResult.error)
          return
        }

        if (!recentResult.ok) {
          setError(recentResult.error)
          return
        }

        setOverview(overviewResult.data)
        setRecent(recentResult.data)
      })
      .catch(() => {
        if (!cancelled) setError('读取首页数据失败，请稍后重试')
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, reloadKey])

  const comparison = overview
    ? getComparison(overview)
    : { label: '较上月 —', className: 'bg-accent-soft text-ink' }

  const totalCents = overview?.totalCents ?? 0
  const count = overview?.count ?? 0
  const dailyAverageCents = overview?.dailyAverageCents ?? 0
  const categoryEntries = overview ? buildCategoryEntries(overview.categories) : []

  return (
    <PageContainer>
      <PageHeader title="首页" description="看看这个月花了多少" showMonth onAdd={onAdd} />

      {error && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-danger/20 bg-[#FBEAEA] px-4 py-3 text-sm text-danger">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重试
          </button>
        </div>
      )}

      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm text-muted">本月支出</p>
            <p className="mt-2 text-[48px] font-semibold leading-none tracking-tight text-ink">
              {overview ? formatYuan(totalCents) : '—'}
            </p>
            <p className="mt-3 text-sm text-muted">
              日均 {overview ? formatYuan(dailyAverageCents) : '—'} · 本月{' '}
              {overview ? count : '—'} 笔
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${comparison.className}`}
          >
            {comparison.label}
          </span>
        </div>

        {overview && count === 0 && (
          <div className="mt-8 rounded-xl border border-dashed border-line bg-[#FAFAF8] px-6 py-8 text-center">
            <p className="text-sm text-muted">
              这个月还没有记录。点右上角「＋ 记一笔」，开始给钱包记账吧。
            </p>
            <button type="button" className="btn-primary mt-4" onClick={onAdd}>
              <Plus className="h-4 w-4" />
              记第一笔
            </button>
          </div>
        )}
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="card p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-ink">分类占比</h2>
            <span className="text-xs text-muted">本月</span>
          </div>

          {categoryEntries.length === 0 ? (
            <EmptyState
              icon={<PieChart className="h-7 w-7" />}
              title={
                error && !overview
                  ? '暂时无法读取分类数据'
                  : overview
                    ? '本月还没有分类数据'
                    : '正在读取…'
              }
              hint={
                error && !overview
                  ? '请点击页面上方的「重试」。'
                  : overview
                    ? '记下第一笔后，这里会显示每个分类的占比。'
                    : undefined
              }
            />
          ) : (
            <ul className="mt-4 space-y-4">
              {categoryEntries.map((entry) => {
                const percent =
                  totalCents > 0 ? (entry.totalCents / totalCents) * 100 : 0

                return (
                  <li key={entry.parentId}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="text-base leading-none">{entry.icon}</span>
                        <span className="truncate text-ink">{entry.name}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {formatYuan(entry.totalCents)} · {percent.toFixed(1)}%
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 overflow-hidden rounded-[4px] bg-accent-soft"
                      title={`${entry.name} ${formatYuan(entry.totalCents)}，占 ${percent.toFixed(1)}%`}
                    >
                      <div
                        className="h-full rounded-r-[4px] bg-chart"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="card p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-ink">最近记录</h2>
            <span className="text-xs text-muted">最新 10 笔</span>
          </div>

          {recent === null ? (
            error ? (
              <EmptyState
                title="暂时无法读取记录"
                hint="请点击页面上方的「重试」。"
              />
            ) : (
              <div className="py-10 text-center text-sm text-muted">正在读取…</div>
            )
          ) : recent.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="h-7 w-7" />}
              title="还没有记录"
              hint="点击右上角「记一笔」开始记账。"
              action={
                <button type="button" className="btn-primary" onClick={onAdd}>
                  <Plus className="h-4 w-4" />
                  记一笔
                </button>
              }
            />
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {recent.map((item) => (
                <li key={item.id} className="py-1">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    title="点击编辑这笔记录"
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-base">
                      {item.parentIcon}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">
                        <span className="text-muted">{item.parentName}</span>
                        <span className="mx-1 text-muted">·</span>
                        <span>{item.categoryName}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {formatShortDate(item.date)}
                        {item.note ? ` · ${item.note}` : ''}
                        {item.paymentMethod ? ` · ${item.paymentMethod}` : ''}
                      </span>
                    </span>

                    <span className="shrink-0 text-sm font-medium tabular-nums text-ink">
                      -{formatYuan(item.amountCents)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageContainer>
  )
}
