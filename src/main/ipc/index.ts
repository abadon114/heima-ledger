import { app, ipcMain } from 'electron'
import { IPC } from '../../shared/ipc'
import type {
  AppInfo,
  CreateCategoryInput,
  CreateTransactionInput,
  ExportCsvInput,
  IpcResult,
  TransactionFilters,
  UpdateCategoryInput
} from '../../shared/types'
import {
  chooseBackupDirectory,
  createManualBackup,
  getBackupConfig,
  openBackupFolder,
  restoreFromBackup,
  setAutoBackupEnabled
} from '../backup'
import { openDataFolder, exportTransactionsCsv } from '../data'
import { getDb } from '../db'
import {
  createCategory,
  deleteCategory,
  listCategoryTree,
  updateCategory
} from '../db/categories'
import {
  createTransaction,
  deleteTransaction,
  getMonthOverview,
  listRecentTransactions,
  listTransactions,
  updateTransaction
} from '../db/transactions'
import { UserFacingError } from '../errors'

function handle<TArgs extends unknown[], TResult>(
  channel: string,
  action: (...args: TArgs) => TResult | Promise<TResult>
): void {
  ipcMain.handle(
    channel,
    async (_event, ...args: TArgs): Promise<IpcResult<TResult>> => {
      try {
        return { ok: true, data: await action(...args) }
      } catch (error) {
        if (error instanceof UserFacingError) {
          return { ok: false, error: error.message }
        }

        console.error(`[ipc] ${channel} 执行失败`, error)
        return { ok: false, error: '操作失败，请稍后重试' }
      }
    }
  )
}

export function registerIpcHandlers(): void {
  handle(IPC.categoriesList, () => listCategoryTree())

  handle(IPC.categoriesCreate, (input: CreateCategoryInput) =>
    createCategory(getDb(), input)
  )

  handle(IPC.categoriesUpdate, (input: UpdateCategoryInput) =>
    updateCategory(getDb(), input)
  )

  handle(IPC.categoriesDelete, (id: number) => deleteCategory(getDb(), id))

  handle(IPC.backupGetConfig, () => getBackupConfig())

  handle(IPC.backupSetAutoEnabled, (enabled: boolean) =>
    setAutoBackupEnabled(enabled)
  )

  handle(IPC.backupChooseDirectory, () => chooseBackupDirectory())

  handle(IPC.backupCreate, () => createManualBackup())

  handle(IPC.backupOpenFolder, () => openBackupFolder())

  handle(IPC.backupRestore, () => restoreFromBackup())

  handle(IPC.dataOpenFolder, () => openDataFolder())

  handle(IPC.dataExportCsv, (input: ExportCsvInput) =>
    exportTransactionsCsv(input)
  )

  handle(IPC.appGetInfo, (): AppInfo => ({
    version: app.getVersion(),
    dataDir: app.getPath('userData'),
    platform: process.platform
  }))

  handle(IPC.transactionsCreate, (input: CreateTransactionInput) =>
    createTransaction(getDb(), input)
  )

  handle(IPC.transactionsUpdate, (id: number, input: CreateTransactionInput) =>
    updateTransaction(getDb(), id, input)
  )

  handle(IPC.transactionsDelete, (id: number) =>
    deleteTransaction(getDb(), id)
  )

  handle(IPC.transactionsList, (filters: TransactionFilters) =>
    listTransactions(getDb(), filters)
  )

  handle(IPC.transactionsRecent, (limit?: number) =>
    listRecentTransactions(getDb(), limit)
  )

  handle(IPC.statsMonthOverview, (month: string) =>
    getMonthOverview(getDb(), month)
  )
}
