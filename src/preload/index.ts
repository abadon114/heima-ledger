import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'
import type {
  AppInfo,
  BackupConfig,
  BackupResult,
  Category,
  CategoryGroup,
  CreateCategoryInput,
  CreateTransactionInput,
  ExportCsvInput,
  ExportCsvResult,
  HeimaApi,
  IpcResult,
  MonthOverview,
  RestoreResult,
  TransactionFilters,
  TransactionListItem,
  TransactionListResult,
  UpdateCategoryInput
} from '../shared/types'

const api: HeimaApi = {
  categories: {
    list: (): Promise<IpcResult<CategoryGroup[]>> =>
      ipcRenderer.invoke(IPC.categoriesList),
    create: (input: CreateCategoryInput): Promise<IpcResult<Category>> =>
      ipcRenderer.invoke(IPC.categoriesCreate, input),
    update: (input: UpdateCategoryInput): Promise<IpcResult<Category>> =>
      ipcRenderer.invoke(IPC.categoriesUpdate, input),
    delete: (id: number): Promise<IpcResult<{ id: number }>> =>
      ipcRenderer.invoke(IPC.categoriesDelete, id)
  },
  app: {
    getInfo: (): Promise<IpcResult<AppInfo>> => ipcRenderer.invoke(IPC.appGetInfo)
  },
  backup: {
    getConfig: (): Promise<IpcResult<BackupConfig>> =>
      ipcRenderer.invoke(IPC.backupGetConfig),
    setAutoEnabled: (enabled: boolean): Promise<IpcResult<BackupConfig>> =>
      ipcRenderer.invoke(IPC.backupSetAutoEnabled, enabled),
    chooseDirectory: (): Promise<IpcResult<BackupConfig>> =>
      ipcRenderer.invoke(IPC.backupChooseDirectory),
    create: (): Promise<IpcResult<BackupResult>> =>
      ipcRenderer.invoke(IPC.backupCreate),
    openFolder: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.backupOpenFolder),
    restore: (): Promise<IpcResult<RestoreResult>> =>
      ipcRenderer.invoke(IPC.backupRestore)
  },
  data: {
    openFolder: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.dataOpenFolder),
    exportCsv: (input: ExportCsvInput): Promise<IpcResult<ExportCsvResult>> =>
      ipcRenderer.invoke(IPC.dataExportCsv, input)
  },
  transactions: {
    create: (input: CreateTransactionInput): Promise<IpcResult<TransactionListItem>> =>
      ipcRenderer.invoke(IPC.transactionsCreate, input),
    update: (id: number, input: CreateTransactionInput): Promise<IpcResult<TransactionListItem>> =>
      ipcRenderer.invoke(IPC.transactionsUpdate, id, input),
    delete: (id: number): Promise<IpcResult<{ id: number }>> =>
      ipcRenderer.invoke(IPC.transactionsDelete, id),
    list: (filters: TransactionFilters): Promise<IpcResult<TransactionListResult>> =>
      ipcRenderer.invoke(IPC.transactionsList, filters),
    recent: (limit = 10): Promise<IpcResult<TransactionListItem[]>> =>
      ipcRenderer.invoke(IPC.transactionsRecent, limit)
  },
  stats: {
    monthOverview: (month: string): Promise<IpcResult<MonthOverview>> =>
      ipcRenderer.invoke(IPC.statsMonthOverview, month)
  }
}

contextBridge.exposeInMainWorld('api', api)
