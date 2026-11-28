import { PAYMENT_METHODS, type PaymentMethod } from '@shared/constants'
import { currentMonthKey } from '@shared/date'
import type {
  CategoryGroup,
  TransactionFilters,
  TransactionListItem,
  TransactionListResult
} from '@shared/types'
import { Pencil, Plus, ReceiptText, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { PageContainer } from '../components/PageContainer'
import { PageHeader } from '../components/PageHeader'
import { formatDateHeading } from '../lib/date'
import { formatYuan } from '../lib/format'

interface LedgerPageProps {
  onAdd: () => void
  onEdit: (transaction: TransactionListItem) => void
  onChanged: (message: string) => void
  refreshKey: number
}

export function LedgerPage({ onAdd, onEdit, onChanged, refreshKey }: LedgerPageProps) {
  const [month, setMonth] = useState(currentMonthKey())
  const [parentCategoryId, setParentCategoryId] = useState<number | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')

  const [categories, setCategories] = useState<CategoryGroup[] | null>(null)
  const [data, setData] = useState<TransactionListResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [deleteTarget, setDeleteTarget] = useState<TransactionListItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(keywordInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [keywordInput])

  useEffect(() => {
    let cancelled = false
    const api = window.api
    if (!api?.categories) return

    api.categories
      .list()
      .then((result) => {
        if (!cancelled && result.ok) {
          setCategories(result.data)
        }
      })
      .catch(() => {
        // 分类筛选加载失败不影响流水展示；只保留「全部分类」选项。
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const transactionsApi = window.api?.transactions
    if (!transactionsApi) {
      setError('应用正在更新，请重启后再试')
      setLoading(false)
      return
    }

    const filters: TransactionFilters = {
      month,
      parentCategoryId,
      paymentMethod,
      keyword
    }

    transactionsApi
      .list(filters)
      .then((result) => {
        if (cancelled) return

        if (!result.ok) {
          setError(result.error)
          return
        }

        setData(result.data)
      })
      .catch(() => {
        if (!cancelled) setError('读取流水失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [month, parentCategoryId, paymentMethod, keyword, refreshKey, reloadKey])

  const groups = useMemo(() => {
    const items = data?.items ?? []
    const result: Array<{
      date: string
      totalCents: number
      items: TransactionListItem[]
    }> = []

    for (const item of items) {
      let group = result[result.length - 1]
      if (!group || group.date !== item.date) {
        group = { date: item.date, totalCents: 0, items: [] }
        result.push(group)
      }
      group.items.push(item)
      group.totalCents += item.amountCents
    }

    return result
  }, [data])

  const hasFilters =
    parentCategoryId !== null || paymentMethod !== null || keyword !== ''

  function clearFilters(): void {
    setParentCategoryId(null)
    setPaymentMethod(null)
    setKeywordInput('')
    setKeyword('')
  }

  async function handleDelete(): Promise<void> {
    if (!deleteTarget || deleting) return

    const transactionsApi = window.api?.transactions
    if (!transactionsApi) {
      setDeleteError('应用正在更新，请重启后再试')
      return
    }

    setDeleting(true)
    setDeleteError(null)

    try {
      const result = await transactionsApi.delete(deleteTarget.id)
      if (!result.ok) {
        setDeleteError(result.error)
        return
      }

      setDeleteTarget(null)
      onChanged('已删除这笔记录')
    } catch {
      setDeleteError('删除失败，请稍后重试')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="流水"
        description="按月查看、搜索和修改每一笔支出"
        showMonth
        month={month}
        onMonthChange={setMonth}
        onAdd={onAdd}
      />

      <div className="card mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="按分类筛选"
            value={parentCategoryId ?? ''}
            onChange={(event) => {
              const value = event.target.value
              setParentCategoryId(value === '' ? null : Number(value))
            }}
            className="h-9 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="">全部分类</option>
            {(categories ?? []).map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>

          <select
            aria-label="按支付方式筛选"
            value={paymentMethod ?? ''}
            onChange={(event) => {
              const value = event.target.value
              setPaymentMethod(value === '' ? null : (value as PaymentMethod))
            }}
            className="h-9 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value="">全部支付方式</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>

          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="搜索备注"
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
              placeholder="搜索备注…"
              className="h-9 w-full rounded-[10px] border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-[#B6B6B0] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-sm text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
            >
              <X className="h-3.5 w-3.5" />
              清除筛选
            </button>
          )}
        </div>
      </div>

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

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-sm text-muted">
          {loading && data
            ? '正在更新…'
            : data
              ? `共 ${data.count} 笔${hasFilters ? '（筛选结果）' : ''}`
              : ''}
        </span>
        <span className="text-sm font-medium tabular-nums text-ink">
          {data ? `合计 ${formatYuan(data.totalCents)}` : ''}
        </span>
      </div>

      <section className="card overflow-hidden">
        {data === null && loading && (
          <div className="px-6 py-12 text-center text-sm text-muted">正在读取…</div>
        )}

        {data === null && !loading && error && (
          <EmptyState
            icon={<ReceiptText className="h-7 w-7" />}
            title="暂时无法读取流水"
            hint="请点击上方的「重试」。"
          />
        )}

        {data && data.items.length === 0 && (
          <EmptyState
            icon={<ReceiptText className="h-7 w-7" />}
            title={hasFilters ? '没有找到符合条件的记录' : '本月还没有流水'}
            hint={
              hasFilters
                ? '试试调整分类、支付方式或搜索关键词。'
                : '点右上角「记一笔」开始记录这个月的支出。'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn-secondary" onClick={clearFilters}>
                  清除筛选
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={onAdd}>
                  <Plus className="h-4 w-4" />
                  记一笔
                </button>
              )
            }
          />
        )}

        {data && data.items.length > 0 && (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            {groups.map((group) => (
              <div key={group.date}>
                <div className="flex items-center justify-between border-b border-line bg-[#FAFAF8] px-5 py-2 text-xs text-muted">
                  <span>{formatDateHeading(group.date)}</span>
                  <span className="tabular-nums">当日 {formatYuan(group.totalCents)}</span>
                </div>

                <ul className="divide-y divide-line">
                  {group.items.map((item) => (
                    <li
                      key={item.id}
                      onClick={() => onEdit(item)}
                      title="点击编辑这笔记录"
                      className="group flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors hover:bg-[#FAFAF8]"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-base">
                        {item.parentIcon}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">
                          <span className="text-muted">{item.parentName}</span>
                          <span className="mx-1 text-muted">·</span>
                          <span>{item.categoryName}</span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {item.note || '无备注'}
                          {item.paymentMethod ? ` · ${item.paymentMethod}` : ''}
                        </p>
                      </div>

                      <span className="shrink-0 text-sm font-medium tabular-nums text-ink">
                        -{formatYuan(item.amountCents)}
                      </span>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          title="编辑"
                          aria-label={`编辑${item.categoryName}记录`}
                          onClick={(event) => {
                            event.stopPropagation()
                            onEdit(item)
                          }}
                          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="删除"
                          aria-label={`删除${item.categoryName}记录`}
                          onClick={(event) => {
                            event.stopPropagation()
                            setDeleteTarget(item)
                            setDeleteError(null)
                          }}
                          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除这笔记录？"
        description={
          deleteTarget
            ? `将删除 ${formatDateHeading(deleteTarget.date)} 的「${deleteTarget.parentName} · ${deleteTarget.categoryName}」${formatYuan(deleteTarget.amountCents)}，删除后无法恢复。`
            : ''
        }
        confirmText="删除"
        busy={deleting}
        error={deleteError}
        onCancel={() => {
          if (deleting) return
          setDeleteTarget(null)
          setDeleteError(null)
        }}
        onConfirm={() => void handleDelete()}
      />
    </PageContainer>
  )
}
