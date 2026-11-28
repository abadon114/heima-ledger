import {
  MAX_AMOUNT_CENTS,
  MAX_NOTE_LENGTH,
  PAYMENT_METHODS,
  type PaymentMethod
} from '@shared/constants'
import { todayString } from '@shared/date'
import type { CategoryGroup, TransactionListItem } from '@shared/types'
import { Loader2, RefreshCw, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent
} from 'react'
import { formatYuan, parseYuanToCents, sanitizeAmountInput } from '../lib/format'

const LAST_CATEGORY_KEY = 'heima:last-category-id'

interface TransactionDialogProps {
  open: boolean
  editingTransaction?: TransactionListItem | null
  onClose: () => void
  onSaved: (message: string) => void
}

export function TransactionDialog({
  open,
  editingTransaction = null,
  onClose,
  onSaved
}: TransactionDialogProps) {
  const [categories, setCategories] = useState<CategoryGroup[] | null>(null)
  const [categoriesError, setCategoriesError] = useState<string | null>(null)
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [categoriesReloadKey, setCategoriesReloadKey] = useState(0)

  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayString())
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null)
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [amountError, setAmountError] = useState<string | null>(null)
  const [categoryError, setCategoryError] = useState<string | null>(null)

  const amountRef = useRef<HTMLInputElement>(null)
  const today = todayString()
  const isEdit = editingTransaction !== null
  const initialAmount = editingTransaction
    ? (editingTransaction.amountCents / 100).toFixed(2)
    : ''
  const dirty = editingTransaction
    ? amount !== initialAmount ||
      date !== editingTransaction.date ||
      selectedCategoryId !== editingTransaction.categoryId ||
      note !== editingTransaction.note ||
      paymentMethod !== (editingTransaction.paymentMethod ?? '')
    : amount.trim() !== '' || note.trim() !== ''
  const selectedGroup =
    categories?.find((group) => group.id === selectedParentId) ?? null
  const selectedCategory =
    selectedGroup?.children.find((child) => child.id === selectedCategoryId) ?? null

  const requestClose = useCallback(() => {
    if (saving) return
    if (dirty && !window.confirm('有未保存的内容，确定关闭吗？')) return
    onClose()
  }, [dirty, onClose, saving])

  // 打开时重置/预填表单，并把焦点放到金额输入框。
  useEffect(() => {
    if (!open) return

    if (editingTransaction) {
      setAmount((editingTransaction.amountCents / 100).toFixed(2))
      setDate(editingTransaction.date)
      setSelectedParentId(editingTransaction.parentId)
      setSelectedCategoryId(editingTransaction.categoryId)
      setNote(editingTransaction.note)
      setPaymentMethod(editingTransaction.paymentMethod ?? '')
    } else {
      setAmount('')
      setDate(todayString())
      setSelectedParentId(null)
      setSelectedCategoryId(null)
      setNote('')
      setPaymentMethod('')
    }

    setFormError(null)
    setAmountError(null)
    setCategoryError(null)
    setSaving(false)

    const timer = window.setTimeout(() => amountRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [editingTransaction, open])

  // 打开时读取分类；如果记住过上次分类且仍然存在，就自动选中它。
  useEffect(() => {
    if (!open) return

    let cancelled = false
    setLoadingCategories(true)
    setCategoriesError(null)

    const api = window.api
    if (!api) {
      setCategoriesError('应用初始化失败，请重启后再试')
      setLoadingCategories(false)
      return
    }

    api.categories
      .list()
      .then((result) => {
        if (cancelled) return

        if (!result.ok) {
          setCategoriesError(result.error)
          return
        }

        setCategories(result.data)

        if (editingTransaction) return

        const rawLastId = window.localStorage.getItem(LAST_CATEGORY_KEY)
        const lastId = rawLastId ? Number(rawLastId) : null
        if (lastId === null || !Number.isInteger(lastId)) return

        for (const group of result.data) {
          const child = group.children.find((item) => item.id === lastId)
          if (child) {
            setSelectedParentId(group.id)
            setSelectedCategoryId(child.id)
            break
          }
        }
      })
      .catch(() => {
        if (!cancelled) setCategoriesError('读取分类失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setLoadingCategories(false)
      })

    return () => {
      cancelled = true
    }
  }, [editingTransaction, open, categoriesReloadKey])

  // Esc 关闭；有未保存内容时先确认。
  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return
      event.preventDefault()
      requestClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, requestClose])

  function selectParent(groupId: number): void {
    setSelectedParentId(groupId)
    setSelectedCategoryId((current) => {
      if (current === null) return null
      const group = categories?.find((item) => item.id === groupId)
      return group?.children.some((child) => child.id === current) ? current : null
    })
    setCategoryError(null)
  }

  function selectCategory(categoryId: number): void {
    setSelectedCategoryId(categoryId)
    setCategoryError(null)
  }

  async function performSave(keepOpen: boolean): Promise<void> {
    if (saving) return

    setFormError(null)
    setAmountError(null)
    setCategoryError(null)

    const cents = parseYuanToCents(amount)
    if (cents === null || cents <= 0) {
      setAmountError('请输入大于 0 的金额，最多两位小数')
      amountRef.current?.focus()
      return
    }

    if (cents > MAX_AMOUNT_CENTS) {
      setAmountError('单笔金额不能超过 9,999,999.99 元')
      amountRef.current?.focus()
      return
    }

    if (!date) {
      setFormError('请选择日期')
      return
    }

    if (date > today) {
      setFormError('不能选择未来日期')
      return
    }

    if (selectedCategoryId === null) {
      setCategoryError('请选择二级分类')
      return
    }

    if (note.trim().length > MAX_NOTE_LENGTH) {
      setFormError('备注不能超过 100 个字')
      return
    }

    const api = window.api
    const transactionsApi = api?.transactions
    if (!api || !transactionsApi) {
      setFormError('应用正在更新，请重启后再试')
      return
    }

    const input = {
      amountCents: cents,
      categoryId: selectedCategoryId,
      date,
      note: note.trim(),
      paymentMethod: paymentMethod === '' ? null : paymentMethod
    }

    setSaving(true)
    try {
      const result = editingTransaction
        ? await transactionsApi.update(editingTransaction.id, input)
        : await transactionsApi.create(input)

      if (!result.ok) {
        setFormError(result.error)
        return
      }

      window.localStorage.setItem(LAST_CATEGORY_KEY, String(selectedCategoryId))
      onSaved(
        editingTransaction
          ? `已更新 ${formatYuan(result.data.amountCents)}`
          : `已记下 ${formatYuan(result.data.amountCents)}`
      )

      if (keepOpen && !editingTransaction) {
        setAmount('')
        setNote('')
        setAmountError(null)
        setFormError(null)
        window.setTimeout(() => amountRef.current?.focus(), 30)
      } else {
        onClose()
      }
    } catch {
      setFormError('保存失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void performSave(false)
  }

  function handleOverlayMouseDown(event: MouseEvent<HTMLDivElement>): void {
    if (event.target === event.currentTarget) {
      requestClose()
    }
  }

  if (!open) return null

  const saveDisabled = saving || loadingCategories || Boolean(categoriesError)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6"
      onMouseDown={handleOverlayMouseDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-dialog-title"
        className="max-h-[calc(100vh-48px)] w-full max-w-[580px] overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-2xl"
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="transaction-dialog-title"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                {isEdit ? '编辑记录' : '记一笔'}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {isEdit ? '修改这笔支出的信息。' : '记录一笔支出，几秒钟就好。'}
              </p>
            </div>

            <button
              type="button"
              onClick={requestClose}
              disabled={saving}
              aria-label="关闭"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <label htmlFor="transaction-amount" className="text-sm font-medium text-ink">
                金额
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-medium text-muted">
                  ¥
                </span>
                <input
                  id="transaction-amount"
                  ref={amountRef}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amount}
                  onChange={(event) => {
                    setAmount(sanitizeAmountInput(event.target.value))
                    setAmountError(null)
                  }}
                  placeholder="0.00"
                  className="h-16 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-3xl font-semibold text-ink placeholder:text-[#C9C9C4] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>
              {amountError && <p className="mt-1.5 text-xs text-danger">{amountError}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink">分类</span>
                {selectedGroup && selectedCategory && (
                  <span className="truncate text-xs text-muted">
                    已选：{selectedGroup.name} / {selectedCategory.name}
                  </span>
                )}
              </div>

              {loadingCategories && (
                <div className="mt-1.5 rounded-[10px] border border-line bg-[#FAFAF8] px-4 py-5 text-center text-sm text-muted">
                  正在读取分类…
                </div>
              )}

              {categoriesError && (
                <div className="mt-1.5 flex items-center justify-between gap-3 rounded-[10px] border border-danger/20 bg-[#FBEAEA] px-4 py-3 text-sm text-danger">
                  <span>{categoriesError}</span>
                  <button
                    type="button"
                    onClick={() => setCategoriesReloadKey((key) => key + 1)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium hover:bg-white/60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    重试
                  </button>
                </div>
              )}

              {!loadingCategories && !categoriesError && categories && (
                <>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {categories.map((group) => {
                      const active = group.id === selectedParentId
                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => selectParent(group.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
                            active
                              ? 'border-accent bg-accent-soft font-medium text-ink'
                              : 'border-line bg-surface text-muted hover:border-accent/60 hover:text-ink'
                          }`}
                        >
                          <span>{group.icon}</span>
                          {group.name}
                        </button>
                      )
                    })}
                  </div>

                  {selectedGroup ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedGroup.children.map((child) => {
                        const active = child.id === selectedCategoryId
                        return (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => selectCategory(child.id)}
                            className={`rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
                              active
                                ? 'border-accent bg-accent font-medium text-ink'
                                : 'border-line bg-page text-ink hover:border-accent/60'
                            }`}
                          >
                            {child.name}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-muted">先选一级大类，再选二级分类。</p>
                  )}
                </>
              )}

              {categoryError && <p className="mt-2 text-xs text-danger">{categoryError}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-ink">日期</span>
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={(event) => setDate(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-ink">
                  支付方式 <span className="font-normal text-muted">（可选）</span>
                </span>
                <select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value as PaymentMethod | '')
                  }
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                >
                  <option value="">不填写</option>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink">
                  备注 <span className="font-normal text-muted">（可选）</span>
                </span>
                <span className="text-[11px] tabular-nums text-muted">
                  {note.length}/{MAX_NOTE_LENGTH}
                </span>
              </div>
              <input
                type="text"
                value={note}
                maxLength={MAX_NOTE_LENGTH}
                onChange={(event) => setNote(event.target.value)}
                placeholder="如：和同事吃午饭"
                className="mt-1.5 h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-ink placeholder:text-[#B6B6B0] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </label>

            {formError && (
              <p className="rounded-[10px] bg-[#FBEAEA] px-3 py-2 text-sm text-danger">
                {formError}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={saving}
              className="rounded-lg px-2 py-1.5 text-sm text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-50"
            >
              取消
            </button>

            <div className="flex items-center gap-3">
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => void performSave(true)}
                  disabled={saveDisabled}
                  className="btn-secondary"
                >
                  保存并再记一笔
                </button>
              )}
              <button type="submit" disabled={saveDisabled} className="btn-primary min-w-[92px]">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? '保存中…' : isEdit ? '保存修改' : '保存'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
