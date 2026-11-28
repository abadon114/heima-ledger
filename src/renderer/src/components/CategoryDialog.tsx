import { MAX_CATEGORY_NAME_LENGTH } from '@shared/constants'
import type { Category } from '@shared/types'
import { Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

export type CategoryDialogMode = 'create-top' | 'create-sub' | 'edit'

const ICON_CHOICES = [
  '📌',
  '🍜',
  '🚇',
  '🛍️',
  '🏠',
  '🎮',
  '💊',
  '📚',
  '🎁',
  '🐱',
  '📦',
  '✈️',
  '🎵',
  '⚽',
  '💡',
  '🛠️'
]

interface CategoryDialogProps {
  mode: CategoryDialogMode
  parentId: number | null
  parentName?: string
  category?: Category | null
  onClose: () => void
  onSaved: (message: string) => void
}

export function CategoryDialog({
  mode,
  parentId,
  parentName,
  category = null,
  onClose,
  onSaved
}: CategoryDialogProps) {
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon || '📌')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  const isTopLevel =
    mode === 'create-top' || (mode === 'edit' && category?.parentId === null)

  useEffect(() => {
    const timer = window.setTimeout(() => nameRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (!saving) onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (saving) return

    const trimmed = name.trim()
    if (trimmed.length === 0) {
      setError('请输入分类名称')
      nameRef.current?.focus()
      return
    }
    if ([...trimmed].length > MAX_CATEGORY_NAME_LENGTH) {
      setError(`分类名称不能超过 ${MAX_CATEGORY_NAME_LENGTH} 个字`)
      return
    }

    const categoriesApi = window.api?.categories
    if (!categoriesApi?.create || !categoriesApi.update) {
      setError('应用正在更新，请重启后再试')
      return
    }

    setSaving(true)
    setError(null)

    try {
      const result =
        mode === 'edit' && category
          ? await categoriesApi.update({
              id: category.id,
              name: trimmed,
              icon: isTopLevel ? icon : ''
            })
          : await categoriesApi.create({
              name: trimmed,
              icon: isTopLevel ? icon : '',
              parentId: mode === 'create-sub' ? parentId : null
            })

      if (!result.ok) {
        setError(result.error)
        return
      }

      onSaved(
        mode === 'edit'
          ? '已保存分类'
          : mode === 'create-top'
            ? '已新增一级大类'
            : '已新增小类'
      )
    } catch {
      setError('保存失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  const title =
    mode === 'create-top'
      ? '新增一级大类'
      : mode === 'create-sub'
        ? `在「${parentName ?? ''}」下新增小类`
        : '编辑分类'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-dialog-title"
        className="w-full max-w-[460px] rounded-2xl border border-line bg-surface p-6 shadow-2xl"
      >
        <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="category-dialog-title"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                {title}
              </h2>
              <p className="mt-1 text-xs text-muted">
                自定义分类会出现在记账和流水筛选里。
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="关闭"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <label className="block">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink">分类名称</span>
                <span className="text-[11px] tabular-nums text-muted">
                  {[...name].length}/{MAX_CATEGORY_NAME_LENGTH}
                </span>
              </div>
              <input
                ref={nameRef}
                value={name}
                maxLength={MAX_CATEGORY_NAME_LENGTH}
                onChange={(event) => {
                  setName(event.target.value)
                  setError(null)
                }}
                placeholder={isTopLevel ? '如：交通、学习' : '如：早餐、打车'}
                className="mt-1.5 h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-ink placeholder:text-[#B6B6B0] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </label>

            {isTopLevel && (
              <div>
                <span className="text-sm font-medium text-ink">图标</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {ICON_CHOICES.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setIcon(choice)}
                      aria-label={`选择图标 ${choice}`}
                      aria-pressed={icon === choice}
                      className={`grid h-9 w-9 place-items-center rounded-lg border text-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
                        icon === choice
                          ? 'border-accent bg-accent-soft'
                          : 'border-line bg-surface hover:bg-page'
                      }`}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-[10px] bg-[#FBEAEA] px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn-secondary"
            >
              取消
            </button>
            <button type="submit" disabled={saving} className="btn-primary min-w-[92px]">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
