import type { AppInfo, TransactionListItem } from '@shared/types'
import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Toast } from './components/Toast'
import { TransactionDialog } from './components/TransactionDialog'
import { useToast } from './hooks/useToast'
import type { PageKey } from './lib/navigation'
import { CategoriesPage } from './pages/CategoriesPage'
import { HomePage } from './pages/HomePage'
import { LedgerPage } from './pages/LedgerPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'

export default function App() {
  const [page, setPage] = useState<PageKey>('home')
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionListItem | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const { toast, showToast } = useToast()

  useEffect(() => {
    let cancelled = false
    const api = window.api
    if (!api) return

    api.app
      .getInfo()
      .then((result) => {
        if (!cancelled && result.ok) {
          setAppInfo(result.data)
        }
      })
      .catch(() => {
        // 读取应用信息失败不影响正常使用
      })

    return () => {
      cancelled = true
    }
  }, [])

  function openAdd(): void {
    setEditingTransaction(null)
    setIsAddOpen(true)
  }

  function openEdit(transaction: TransactionListItem): void {
    setEditingTransaction(transaction)
    setIsAddOpen(true)
  }

  function handleDataChanged(message: string): void {
    showToast(message)
    setRefreshKey((key) => key + 1)
  }

  return (
    <div className="flex h-screen overflow-hidden bg-page text-ink">
      <Sidebar activePage={page} onNavigate={setPage} version={appInfo?.version} />

      <main className="min-w-0 flex-1 overflow-y-auto">
        {page === 'home' && (
          <HomePage onAdd={openAdd} onEdit={openEdit} refreshKey={refreshKey} />
        )}
        {page === 'ledger' && (
          <LedgerPage
            onAdd={openAdd}
            onEdit={openEdit}
            onChanged={handleDataChanged}
            refreshKey={refreshKey}
          />
        )}
        {page === 'stats' && (
          <StatsPage onAdd={openAdd} refreshKey={refreshKey} />
        )}
        {page === 'categories' && (
          <CategoriesPage onChanged={handleDataChanged} refreshKey={refreshKey} />
        )}
        {page === 'settings' && (
          <SettingsPage appInfo={appInfo} onNotify={showToast} />
        )}
      </main>

      <TransactionDialog
        open={isAddOpen}
        editingTransaction={editingTransaction}
        onClose={() => {
          setIsAddOpen(false)
          setEditingTransaction(null)
        }}
        onSaved={handleDataChanged}
      />

      <Toast message={toast} />
    </div>
  )
}
