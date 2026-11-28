import type { Category, CategoryGroup } from '@shared/types'
import {
  ChevronDown,
  Pencil,
  Plus,
  RefreshCw,
  Tags,
  Trash2
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CategoryDialog,
  type CategoryDialogMode
} from '../components/CategoryDialog'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { PageContainer } from '../components/PageContainer'
import { PageHeader } from '../components/PageHeader'

interface CategoriesPageProps {
  onChanged: (message: string) => void
  refreshKey: number
}

interface CategoryDialogState {
  mode: CategoryDialogMode
  parentId: number | null
  parentName?: string
  category: Category | null
}

export function CategoriesPage({ onChanged, refreshKey }: CategoriesPageProps) {
  const [groups, setGroups] = useState<CategoryGroup[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set())
  const [reloadKey, setReloadKey] = useState(0)

  const [dialogState, setDialogState] = useState<CategoryDialogState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const api = window.api
    if (!api?.categories) {
      setError('应用初始化失败，请重启后再试')
      setLoading(false)
      return
    }

    api.categories
      .list()
      .then((result) => {
        if (cancelled) return

        if (!result.ok) {
          setError(result.error)
          return
        }

        setGroups(result.data)
        setExpanded((current) => {
          if (current.size > 0) return current
          return result.data.length > 0 ? new Set([result.data[0].id]) : new Set()
        })
      })
      .catch(() => {
        if (!cancelled) setError('读取分类失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, reloadKey])

  function toggle(groupId: number): void {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(groupId)) {
        next.delete(groupId)
      } else {
        next.add(groupId)
      }
      return next
    })
  }

  function openCreateTop(): void {
    setDialogState({ mode: 'create-top', parentId: null, category: null })
  }

  function openCreateSub(group: CategoryGroup): void {
    setExpanded((previous) => new Set(previous).add(group.id))
    setDialogState({
      mode: 'create-sub',
      parentId: group.id,
      parentName: group.name,
      category: null
    })
  }

  function openEdit(category: Category, parentName?: string): void {
    setDialogState({
      mode: 'edit',
      parentId: category.parentId,
      parentName,
      category
    })
  }

  function openDelete(category: Category): void {
    setDeleteTarget(category)
    setDeleteError(null)
  }

  async function handleDelete(): Promise<void> {
    if (!deleteTarget || deleting) return

    const categoriesApi = window.api?.categories
    if (!categoriesApi?.delete) {
      setDeleteError('应用正在更新，请重启后再试')
      return
    }

    setDeleting(true)
    setDeleteError(null)

    try {
      const result = await categoriesApi.delete(deleteTarget.id)
      if (!result.ok) {
        setDeleteError(result.error)
        return
      }

      setDeleteTarget(null)
      onChanged('已删除分类')
    } catch {
      setDeleteError('删除失败，请稍后重试')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="分类"
        description="管理支出分类；内置分类不可修改或删除"
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          自定义分类可以随时添加；被使用的分类不能删除。
        </p>
        <button type="button" className="btn-primary" onClick={openCreateTop}>
          <Plus className="h-4 w-4" />
          新增一级大类
        </button>
      </div>

      {error && groups && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-danger/20 bg-[#FBEAEA] px-4 py-3 text-sm text-danger">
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

      {groups === null && loading && (
        <div className="card p-10 text-center text-sm text-muted">正在读取分类…</div>
      )}

      {groups === null && !loading && error && (
        <div className="card px-6">
          <EmptyState
            icon={<Tags className="h-7 w-7" />}
            title="暂时无法读取分类"
            hint="请点击上方的「重试」。"
          />
        </div>
      )}

      {groups && groups.length === 0 && (
        <div className="card px-6">
          <EmptyState
            icon={<Tags className="h-7 w-7" />}
            title="还没有分类"
            hint="分类数据应在首次启动时自动创建，请尝试重新打开应用。"
            action={
              <button type="button" className="btn-primary" onClick={openCreateTop}>
                <Plus className="h-4 w-4" />
                新增一级大类
              </button>
            }
          />
        </div>
      )}

      {groups && groups.length > 0 && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {groups.map((group) => {
              const isExpanded = expanded.has(group.id)

              return (
                <section key={group.id} className="card p-4">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(group.id)}
                      aria-expanded={isExpanded}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-xl">
                        {group.icon}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-medium text-ink">{group.name}</span>
                          <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] text-muted">
                            {group.isPreset ? '内置' : '自定义'}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {group.children.length} 个二级分类
                        </span>
                      </span>

                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {!group.isPreset && (
                      <div className="flex shrink-0 items-center gap-1 pt-1">
                        <button
                          type="button"
                          title="编辑分类"
                          aria-label={`编辑分类${group.name}`}
                          onClick={() => openEdit(group)}
                          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="删除分类"
                          aria-label={`删除分类${group.name}`}
                          onClick={() => openDelete(group)}
                          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="mt-3 border-t border-line pt-2">
                      {group.children.length > 0 ? (
                        <ul className="divide-y divide-line">
                          {group.children.map((child) => (
                            <li
                              key={child.id}
                              className="flex items-center justify-between gap-3 py-2"
                            >
                              <span className="truncate text-sm text-ink">
                                {child.name}
                              </span>

                              {child.isPreset ? (
                                <span className="shrink-0 text-[10px] text-muted">
                                  内置
                                </span>
                              ) : (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    title="编辑小类"
                                    aria-label={`编辑小类${child.name}`}
                                    onClick={() => openEdit(child, group.name)}
                                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="删除小类"
                                    aria-label={`删除小类${child.name}`}
                                    onClick={() => openDelete(child)}
                                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-page hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="py-2 text-xs text-muted">还没有小类。</p>
                      )}

                      <button
                        type="button"
                        onClick={() => openCreateSub(group)}
                        className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        添加小类
                      </button>
                    </div>
                  )}
                </section>
              )
            })}
          </div>

          <p className="mt-5 text-xs leading-5 text-muted">
            内置分类不可修改或删除；自定义分类可以编辑和删除，删除前会检查是否被记账使用。
          </p>
        </div>
      )}

      {dialogState && (
        <CategoryDialog
          key={`${dialogState.mode}-${dialogState.category?.id ?? 'new'}-${
            dialogState.parentId ?? 'root'
          }`}
          mode={dialogState.mode}
          parentId={dialogState.parentId}
          parentName={dialogState.parentName}
          category={dialogState.category}
          onClose={() => setDialogState(null)}
          onSaved={(message) => {
            setDialogState(null)
            onChanged(message)
          }}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除这个分类？"
        description={
          deleteTarget
            ? deleteTarget.parentId === null
              ? `确定删除一级分类「${deleteTarget.name}」？只有未被使用、且没有二级分类的自定义分类才能删除。`
              : `确定删除小类「${deleteTarget.name}」？只有未被使用的自定义分类才能删除。`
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
