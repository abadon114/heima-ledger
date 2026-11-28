import type { PaymentMethod } from './constants'

export interface Category {
  id: number
  parentId: number | null
  name: string
  icon: string
  sortOrder: number
  isPreset: boolean
}

export interface CategoryGroup extends Category {
  children: Category[]
}

export interface AppInfo {
  version: string
  dataDir: string
  platform: string
}

export interface CreateCategoryInput {
  name: string
  icon: string
  parentId: number | null
}

export interface UpdateCategoryInput {
  id: number
  name: string
  icon: string
}

export interface BackupConfig {
  autoBackupEnabled: boolean
  backupDir: string
}

export interface BackupResult {
  filePath: string
}

export interface RestoreResult {
  canceled: boolean
  restored: boolean
}

export interface ExportCsvInput {
  scope: 'all' | 'month'
  month?: string
}

export interface ExportCsvResult {
  canceled: boolean
  filePath: string | null
  count: number
}

export interface TransactionListItem {
  id: number
  amountCents: number
  date: string
  note: string
  paymentMethod: PaymentMethod | null
  categoryId: number
  categoryName: string
  parentId: number
  parentName: string
  parentIcon: string
}

export interface CreateTransactionInput {
  amountCents: number
  categoryId: number
  date: string
  note: string
  paymentMethod: PaymentMethod | null
}

export interface CategoryShare {
  parentId: number
  name: string
  icon: string
  totalCents: number
}

export interface TransactionFilters {
  month: string
  parentCategoryId?: number | null
  paymentMethod?: PaymentMethod | null
  keyword?: string
}

export interface TransactionListResult {
  items: TransactionListItem[]
  count: number
  totalCents: number
}

export interface MonthOverview {
  month: string
  totalCents: number
  count: number
  previousTotalCents: number
  dailyAverageCents: number
  categories: CategoryShare[]
}

export interface IpcSuccess<T> {
  ok: true
  data: T
}

export interface IpcFailure {
  ok: false
  error: string
}

export type IpcResult<T> = IpcSuccess<T> | IpcFailure

export interface HeimaApi {
  categories: {
    list: () => Promise<IpcResult<CategoryGroup[]>>
    create: (input: CreateCategoryInput) => Promise<IpcResult<Category>>
    update: (input: UpdateCategoryInput) => Promise<IpcResult<Category>>
    delete: (id: number) => Promise<IpcResult<{ id: number }>>
  }
  app: {
    getInfo: () => Promise<IpcResult<AppInfo>>
  }
  backup: {
    getConfig: () => Promise<IpcResult<BackupConfig>>
    setAutoEnabled: (enabled: boolean) => Promise<IpcResult<BackupConfig>>
    chooseDirectory: () => Promise<IpcResult<BackupConfig>>
    create: () => Promise<IpcResult<BackupResult>>
    openFolder: () => Promise<IpcResult<void>>
    restore: () => Promise<IpcResult<RestoreResult>>
  }
  data: {
    openFolder: () => Promise<IpcResult<void>>
    exportCsv: (input: ExportCsvInput) => Promise<IpcResult<ExportCsvResult>>
  }
  transactions: {
    create: (input: CreateTransactionInput) => Promise<IpcResult<TransactionListItem>>
    update: (id: number, input: CreateTransactionInput) => Promise<IpcResult<TransactionListItem>>
    delete: (id: number) => Promise<IpcResult<{ id: number }>>
    list: (filters: TransactionFilters) => Promise<IpcResult<TransactionListResult>>
    recent: (limit?: number) => Promise<IpcResult<TransactionListItem[]>>
  }
  stats: {
    monthOverview: (month: string) => Promise<IpcResult<MonthOverview>>
  }
}
