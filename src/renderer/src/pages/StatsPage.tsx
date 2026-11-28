import { currentMonthKey, shiftMonthKey } from '@shared/date'
import type { TransactionListItem } from '@shared/types'
import { ArrowLeft, PieChart, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { EmptyState } from '../components/EmptyState'
import { PageContainer } from '../components/PageContainer'
import { PageHeader } from '../components/PageHeader'
import { CHART_THEME, formatCompactYuan } from '../lib/chart-theme'
import { formatMonthKeyLabel, formatShortDate } from '../lib/date'
import { formatYuan } from '../lib/format'
import {
  buildMonthStats,
  type CategoryGroupStat,
  type MonthStats
} from '../lib/stats'

interface StatsPageProps {
  onAdd: () => void
  refreshKey: number
}

interface StatCardProps {
  label: string
  value: string
  hint?: string
  suffix?: string
}

interface CategoryRowProps {
  name: string
  icon?: string
  totalCents: number
  baseCents: number
  onClick?: () => void
}

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: `1px solid ${CHART_THEME.grid}`,
  background: CHART_THEME.surface,
  boxShadow: '0 8px 24px rgba(23, 23, 23, 0.08)',
  fontSize: 12
}

const TOOLTIP_LABEL_STYLE = {
  color: CHART_THEME.ink,
  fontWeight: 500
}

const TOOLTIP_ITEM_STYLE = {
  color: CHART_THEME.axis
}

const AXIS_TICK = {
  fontSize: 11,
  fill: CHART_THEME.axis
}

function StatCard({ label, value, hint, suffix }: StatCardProps) {
  return (
    <section className="card p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-[26px] font-semibold leading-none tracking-tight text-ink">
        {value}
        {suffix && <span className="ml-1 text-sm font-normal text-muted">{suffix}</span>}
      </p>
      {hint && <p className="mt-2 truncate text-xs text-muted">{hint}</p>}
    </section>
  )
}

function CategoryRow({ name, icon, totalCents, baseCents, onClick }: CategoryRowProps) {
  const percent = baseCents > 0 ? (totalCents / baseCents) * 100 : 0

  const content = (
    <>
      <span className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          {icon ? (
            <span className="text-base leading-none">{icon}</span>
          ) : (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-chart" />
          )}
          <span className="truncate text-ink">{name}</span>
        </span>
        <span className="shrink-0 text-xs tabular-nums text-muted">
          {formatYuan(totalCents)} · {percent.toFixed(1)}%
        </span>
      </span>
      <span className="mt-1.5 block h-2 overflow-hidden rounded-[4px] bg-accent-soft">
        <span
          className="block h-full rounded-r-[4px] bg-chart"
          style={{ width: `${percent}%` }}
        />
      </span>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
      >
        {content}
      </button>
    )
  }

  return <div className="px-2 py-2">{content}</div>
}

export function StatsPage({ onAdd, refreshKey }: StatsPageProps) {
  const [month, setMonth] = useState(currentMonthKey())
  const [data, setData] = useState<MonthStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const api = window.api?.transactions
    if (!api) {
      setError('应用正在更新，请重启后再试')
      setLoading(false)
      return
    }

    const months = Array.from({ length: 6 }, (_, index) =>
      shiftMonthKey(month, index - 5)
    )

    Promise.all(months.map((item) => api.list({ month: item })))
      .then((results) => {
        if (cancelled) return

        let selectedItems: TransactionListItem[] | null = null
        const totals: Array<{ month: string; totalCents: number }> = []

        for (let index = 0; index < results.length; index += 1) {
          const result = results[index]

          if (!result.ok) {
            setError(result.error)
            return
          }

          totals.push({
            month: months[index],
            totalCents: result.data.totalCents
          })

          if (index === results.length - 1) {
            selectedItems = result.data.items
          }
        }

        if (!selectedItems) return
        setData(buildMonthStats(month, selectedItems, totals))
      })
      .catch(() => {
        if (!cancelled) setError('读取统计数据失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [month, refreshKey, reloadKey])

  function changeMonth(nextMonth: string): void {
    setSelectedParentId(null)
    setMonth(nextMonth)
  }

  function clearSelection(): void {
    setSelectedParentId(null)
  }

  const monthLabel = formatMonthKeyLabel(month)
  const selectedParent: CategoryGroupStat | null =
    data?.categories.find((category) => category.parentId === selectedParentId) ?? null
  const maxDay =
    data && data.daily.length > 0
      ? data.daily.reduce((max, day) =>
          day.totalCents > max.totalCents ? day : max
        )
      : null

  return (
    <PageContainer>
      <PageHeader
        title="统计"
        description="看看钱都花在了哪里"
        showMonth
        month={month}
        onMonthChange={changeMonth}
        onAdd={onAdd}
      />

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

      {data === null && loading && (
        <div className="card px-6 py-12 text-center text-sm text-muted">
          正在读取统计数据…
        </div>
      )}

      {data === null && !loading && error && (
        <div className="card px-6">
          <EmptyState
            icon={<PieChart className="h-7 w-7" />}
            title="暂时无法读取统计数据"
            hint="请点击上方的「重试」。"
          />
        </div>
      )}

      {data && data.count === 0 && (
        <div className="card px-6">
          <EmptyState
            icon={<PieChart className="h-7 w-7" />}
            title="本月还没有支出记录"
            hint="记一笔之后，这里会显示月度总览、分类排行和趋势图。"
            action={
              <button type="button" className="btn-primary" onClick={onAdd}>
                <Plus className="h-4 w-4" />
                记一笔
              </button>
            }
          />
        </div>
      )}

      {data && data.count > 0 && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="本月支出" value={formatYuan(data.totalCents)} />
            <StatCard label="日均支出" value={formatYuan(data.dailyAverageCents)} />
            <StatCard label="记录笔数" value={String(data.count)} suffix="笔" />
            <StatCard
              label="最大单笔"
              value={
                data.largestTransaction
                  ? formatYuan(data.largestTransaction.amountCents)
                  : '—'
              }
              hint={
                data.largestTransaction
                  ? `${data.largestTransaction.parentName} · ${data.largestTransaction.categoryName} · ${formatShortDate(data.largestTransaction.date)}`
                  : '暂无记录'
              }
            />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="card p-6 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium text-ink">每日支出</h2>
                  <p className="mt-1 text-xs text-muted">
                    {monthLabel} · 1–{data.daily.length} 日
                  </p>
                </div>
                {maxDay && (
                  <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs text-ink">
                    最高 {formatShortDate(maxDay.date)} · {formatYuan(maxDay.totalCents)}
                  </span>
                )}
              </div>

              <div
                className="mt-4 h-[220px] min-w-0"
                role="img"
                aria-label={`${monthLabel}每日支出柱状图`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.daily}
                    margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                    barCategoryGap="28%"
                  >
                    <CartesianGrid stroke={CHART_THEME.grid} vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={18}
                      tickFormatter={(value) => `${value}日`}
                    />
                    <YAxis
                      width={44}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => formatCompactYuan(Number(value))}
                    />
                    <Tooltip
                      cursor={{ fill: CHART_THEME.cursor }}
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      formatter={(value) => [formatYuan(Number(value)), '支出']}
                      labelFormatter={(label) => `${monthLabel}${label}日`}
                    />
                    <Bar
                      dataKey="totalCents"
                      fill={CHART_THEME.bar}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={14}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <table className="sr-only">
                <caption>{monthLabel}每日支出</caption>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>支出</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((day) => (
                    <tr key={day.date}>
                      <td>{day.date}</td>
                      <td>{formatYuan(day.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="card p-6 lg:col-span-5">
              <div>
                <h2 className="text-sm font-medium text-ink">近 6 个月</h2>
                <p className="mt-1 text-xs text-muted">截至 {monthLabel}</p>
              </div>

              <div
                className="mt-4 h-[220px] min-w-0"
                role="img"
                aria-label="近 6 个月支出柱状图"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.lastSixMonths}
                    margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                    barCategoryGap="30%"
                  >
                    <CartesianGrid stroke={CHART_THEME.grid} vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) =>
                        `${Number(String(value).slice(5, 7))}月`
                      }
                    />
                    <YAxis
                      width={44}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => formatCompactYuan(Number(value))}
                    />
                    <Tooltip
                      cursor={{ fill: CHART_THEME.cursor }}
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      formatter={(value) => [formatYuan(Number(value)), '支出']}
                      labelFormatter={(label) => formatMonthKeyLabel(String(label))}
                    />
                    <Bar
                      dataKey="totalCents"
                      fill={CHART_THEME.bar}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <table className="sr-only">
                <caption>近 6 个月支出</caption>
                <thead>
                  <tr>
                    <th>月份</th>
                    <th>支出</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lastSixMonths.map((item) => (
                    <tr key={item.month}>
                      <td>{formatMonthKeyLabel(item.month)}</td>
                      <td>{formatYuan(item.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <section className="card mt-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-ink">
                  {selectedParent ? `分类明细 · ${selectedParent.name}` : '分类排行'}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {selectedParent
                    ? `占本月支出 ${((selectedParent.totalCents / data.totalCents) * 100).toFixed(1)}%，下面是各二级分类的占比`
                    : '点击任一分类，查看它下面各二级分类的支出'}
                </p>
              </div>

              {selectedParent && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                >
                  <ArrowLeft className="h-4 w-4" />
                  返回全部分类
                </button>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-1 lg:grid-cols-2">
              {selectedParent
                ? selectedParent.children.map((child) => (
                    <CategoryRow
                      key={child.categoryId}
                      name={child.name}
                      totalCents={child.totalCents}
                      baseCents={selectedParent.totalCents}
                    />
                  ))
                : data.categories.map((category) => (
                    <CategoryRow
                      key={category.parentId}
                      name={category.name}
                      icon={category.icon}
                      totalCents={category.totalCents}
                      baseCents={data.totalCents}
                      onClick={() => setSelectedParentId(category.parentId)}
                    />
                  ))}
            </div>
          </section>
        </div>
      )}
    </PageContainer>
  )
}
