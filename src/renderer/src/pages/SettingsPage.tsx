import { currentMonthKey } from '@shared/date'
import type { AppInfo, BackupConfig } from '@shared/types'
import {
  Database,
  Download,
  FolderOpen,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageContainer } from '../components/PageContainer'
import { PageHeader } from '../components/PageHeader'

const PLATFORM_LABELS: Record<string, string> = {
  win32: 'Windows',
  darwin: 'macOS',
  linux: 'Linux'
}

interface SettingsPageProps {
  appInfo: AppInfo | null
  onNotify: (message: string) => void
}

export function SettingsPage({ appInfo, onNotify }: SettingsPageProps) {
  const [config, setConfig] = useState<BackupConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [configLoading, setConfigLoading] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [lastBackupPath, setLastBackupPath] = useState<string | null>(null)
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    setConfigLoading(true)
    setConfigError(null)

    const backupApi = window.api?.backup
    if (!backupApi?.getConfig) {
      setConfigError('应用正在更新，请重启后再试')
      setConfigLoading(false)
      return
    }

    backupApi
      .getConfig()
      .then((result) => {
        if (cancelled) return
        if (result.ok) {
          setConfig(result.data)
        } else {
          setConfigError(result.error)
        }
      })
      .catch(() => {
        if (!cancelled) setConfigError('读取备份设置失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const platformLabel = appInfo
    ? (PLATFORM_LABELS[appInfo.platform] ?? appInfo.platform)
    : '读取中…'

  async function toggleAutoBackup(): Promise<void> {
    if (!config || busy) return

    const backupApi = window.api?.backup
    if (!backupApi?.setAutoEnabled) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('auto')
    try {
      const result = await backupApi.setAutoEnabled(!config.autoBackupEnabled)
      if (!result.ok) {
        onNotify(result.error)
        return
      }
      setConfig(result.data)
      onNotify(
        result.data.autoBackupEnabled ? '已开启自动备份' : '已关闭自动备份'
      )
    } catch {
      onNotify('设置失败，请稍后重试')
    } finally {
      setBusy(null)
    }
  }

  async function chooseBackupDirectory(): Promise<void> {
    if (busy) return

    const backupApi = window.api?.backup
    if (!backupApi?.chooseDirectory) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('dir')
    try {
      const result = await backupApi.chooseDirectory()
      if (!result.ok) {
        onNotify(result.error)
        return
      }

      const changed = result.data.backupDir !== config?.backupDir
      setConfig(result.data)
      if (changed) onNotify('备份位置已更新')
    } catch {
      onNotify('选择备份文件夹失败，请稍后重试')
    } finally {
      setBusy(null)
    }
  }

  async function backupNow(): Promise<void> {
    if (busy) return

    const backupApi = window.api?.backup
    if (!backupApi?.create) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('backup')
    try {
      const result = await backupApi.create()
      if (!result.ok) {
        onNotify(result.error)
        return
      }
      setLastBackupPath(result.data.filePath)
      onNotify('备份成功')
    } catch {
      onNotify('备份失败，请稍后重试')
    } finally {
      setBusy(null)
    }
  }

  async function openBackupFolder(): Promise<void> {
    if (busy) return

    const backupApi = window.api?.backup
    if (!backupApi?.openFolder) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('open-backup')
    try {
      const result = await backupApi.openFolder()
      if (!result.ok) onNotify(result.error)
    } catch {
      onNotify('无法打开备份文件夹')
    } finally {
      setBusy(null)
    }
  }

  async function openDataFolder(): Promise<void> {
    if (busy) return

    const dataApi = window.api?.data
    if (!dataApi?.openFolder) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('open-data')
    try {
      const result = await dataApi.openFolder()
      if (!result.ok) onNotify(result.error)
    } catch {
      onNotify('无法打开数据文件夹')
    } finally {
      setBusy(null)
    }
  }

  async function exportCsv(scope: 'all' | 'month'): Promise<void> {
    if (busy) return

    const dataApi = window.api?.data
    if (!dataApi?.exportCsv) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    const action = scope === 'all' ? 'export-all' : 'export-month'
    setBusy(action)

    try {
      const result = await dataApi.exportCsv(
        scope === 'month'
          ? { scope, month: currentMonthKey() }
          : { scope }
      )

      if (!result.ok) {
        onNotify(result.error)
        return
      }

      if (result.data.canceled) {
        onNotify('已取消导出')
        return
      }

      onNotify(`已导出 ${result.data.count} 笔记录`)
    } catch {
      onNotify('导出失败，请稍后重试')
    } finally {
      setBusy(null)
    }
  }

  async function restoreBackup(): Promise<void> {
    setRestoreConfirmOpen(false)
    if (busy) return

    const backupApi = window.api?.backup
    if (!backupApi?.restore) {
      onNotify('应用正在更新，请重启后再试')
      return
    }

    setBusy('restore')
    try {
      const result = await backupApi.restore()
      if (!result.ok) {
        onNotify(result.error)
        return
      }

      if (result.data.canceled) {
        onNotify('已取消恢复')
        return
      }

      onNotify('恢复成功，正在重新加载…')
      window.setTimeout(() => window.location.reload(), 800)
    } catch {
      onNotify('恢复失败，请稍后重试')
    } finally {
      setBusy(null)
    }
  }

  const actionsDisabled = busy !== null

  return (
    <PageContainer>
      <PageHeader title="设置" description="应用信息与数据说明" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-medium text-ink">应用信息</h2>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">版本</dt>
              <dd className="text-ink">{appInfo?.version ?? '读取中…'}</dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">运行平台</dt>
              <dd className="text-ink">{platformLabel}</dd>
            </div>

            <div>
              <dt className="text-muted">数据文件夹</dt>
              <dd className="mt-1 select-text break-all rounded-lg bg-page px-3 py-2 font-mono text-xs leading-5 text-ink">
                {appInfo?.dataDir ?? '读取中…'}
              </dd>
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void openDataFolder()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-50"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                打开数据文件夹
              </button>
            </div>
          </dl>
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-medium text-ink">数据与备份</h2>
          </div>

          {configError && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-danger/20 bg-[#FBEAEA] px-3 py-2 text-xs text-danger">
              <span>{configError}</span>
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 font-medium hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50"
              >
                <RefreshCw className="h-3 w-3" />
                重试
              </button>
            </div>
          )}

          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-ink">自动备份</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                每天首次启动时自动备份一次，保留最近 30 份。
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-label="自动备份"
              aria-checked={config?.autoBackupEnabled ?? false}
              disabled={!config || configLoading || actionsDisabled}
              onClick={() => void toggleAutoBackup()}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:cursor-not-allowed disabled:opacity-50 ${
                config?.autoBackupEnabled ? 'bg-chart' : 'bg-[#D8D8D4]'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  config?.autoBackupEnabled ? 'translate-x-[22px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="mt-4">
            <p className="text-xs text-muted">备份位置</p>
            <div className="mt-1 flex items-start gap-2">
              <p className="min-w-0 flex-1 select-text break-all rounded-lg bg-page px-3 py-2 font-mono text-xs leading-5 text-ink">
                {config?.backupDir ?? (configLoading ? '读取中…' : '—')}
              </p>
              <button
                type="button"
                disabled={configLoading || actionsDisabled}
                onClick={() => void chooseBackupDirectory()}
                className="btn-secondary h-9 shrink-0 px-3 text-xs"
              >
                更改…
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={actionsDisabled || configLoading}
              onClick={() => void backupNow()}
              className="btn-primary"
            >
              {busy === 'backup' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              {busy === 'backup' ? '备份中…' : '立即备份'}
            </button>
            <button
              type="button"
              disabled={actionsDisabled}
              onClick={() => void openBackupFolder()}
              className="btn-secondary"
            >
              <FolderOpen className="h-4 w-4" />
              打开备份文件夹
            </button>
          </div>

          {lastBackupPath && (
            <p className="mt-3 break-all text-[11px] leading-5 text-muted">
              最近备份：{lastBackupPath}
            </p>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-medium text-ink">导出流水</h2>
          </div>

          <p className="mt-2 text-sm leading-6 text-muted">
            导出为 CSV 文件，Excel 可直接打开。包含日期、分类、金额、支付方式和备注。
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={actionsDisabled}
              onClick={() => void exportCsv('all')}
              className="btn-secondary"
            >
              {busy === 'export-all' && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy === 'export-all' ? '导出中…' : '导出全部流水'}
            </button>
            <button
              type="button"
              disabled={actionsDisabled}
              onClick={() => void exportCsv('month')}
              className="btn-secondary"
            >
              {busy === 'export-month' && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy === 'export-month' ? '导出中…' : '导出本月流水'}
            </button>
          </div>
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-medium text-ink">从备份恢复</h2>
          </div>

          <p className="mt-2 text-sm leading-6 text-muted">
            选择一个黑马记账的 .db 备份文件，用它替换当前账本。恢复前会自动备份当前数据。
          </p>

          <button
            type="button"
            disabled={actionsDisabled}
            onClick={() => setRestoreConfirmOpen(true)}
            className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-danger/30 bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-[#FBEAEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            从备份恢复
          </button>
        </section>

        <section className="card p-6 lg:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-muted" />
            <h2 className="text-sm font-medium text-ink">隐私说明</h2>
          </div>

          <p className="mt-3 text-sm leading-6 text-muted">
            本应用不联网、不上传任何数据、不需要账号。账本数据完全属于你；备份文件包含全部账本内容，请妥善保管。
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={restoreConfirmOpen}
        title="从备份恢复？"
        description="恢复会用备份文件覆盖当前账本。恢复前会先自动备份当前数据，但这仍是一次覆盖操作，请确认你选择的是正确的备份。"
        confirmText="继续选择备份"
        busy={busy === 'restore'}
        onCancel={() => {
          if (busy === 'restore') return
          setRestoreConfirmOpen(false)
        }}
        onConfirm={() => void restoreBackup()}
      />
    </PageContainer>
  )
}
