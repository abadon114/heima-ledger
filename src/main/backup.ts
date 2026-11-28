import { app, dialog, shell } from 'electron'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  unlinkSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pad2, toDateString, todayString } from '../shared/date'
import type { BackupConfig, BackupResult, RestoreResult } from '../shared/types'
import { backupDatabaseToFile } from './db/backup'
import { closeDatabase, getDb, getDbPath, initDatabase } from './db'
import { getSetting, setSetting } from './db/settings'
import { UserFacingError } from './errors'

const AUTO_BACKUP_ENABLED_KEY = 'auto_backup_enabled'
const BACKUP_DIR_KEY = 'backup_dir'
const LAST_AUTO_BACKUP_DATE_KEY = 'last_auto_backup_date'
const AUTO_BACKUP_PREFIX = '黑马记账-自动备份-'
const MANUAL_BACKUP_PREFIX = '黑马记账-手动备份-'
const RESTORE_BACKUP_PREFIX = '黑马记账-恢复前备份-'

export function getDefaultBackupDir(): string {
  try {
    return join(app.getPath('documents'), '黑马记账备份')
  } catch {
    return join(app.getPath('userData'), 'backups')
  }
}

export function getBackupDir(): string {
  return getSetting(getDb(), BACKUP_DIR_KEY) || getDefaultBackupDir()
}

export function getBackupConfig(): BackupConfig {
  const db = getDb()
  return {
    autoBackupEnabled:
      (getSetting(db, AUTO_BACKUP_ENABLED_KEY) ?? '1') === '1',
    backupDir: getBackupDir()
  }
}

export function setAutoBackupEnabled(enabled: boolean): BackupConfig {
  if (typeof enabled !== 'boolean') {
    throw new UserFacingError('自动备份设置不正确')
  }

  setSetting(getDb(), AUTO_BACKUP_ENABLED_KEY, enabled ? '1' : '0')
  return getBackupConfig()
}

export async function chooseBackupDirectory(): Promise<BackupConfig> {
  const currentDir = getBackupDir()
  const result = await dialog.showOpenDialog({
    title: '选择备份文件夹',
    defaultPath: existsSync(currentDir) ? currentDir : app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory']
  })

  if (result.canceled || result.filePaths.length === 0) {
    return getBackupConfig()
  }

  setSetting(getDb(), BACKUP_DIR_KEY, result.filePaths[0])
  return getBackupConfig()
}

function formatFileTimestamp(now: Date = new Date()): string {
  return `${toDateString(now)}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`
}

function ensureUniquePath(dir: string, fileName: string): string {
  const direct = join(dir, fileName)
  if (!existsSync(direct)) return direct

  const base = fileName.endsWith('.db') ? fileName.slice(0, -3) : fileName
  return join(dir, `${base}-${Date.now()}.db`)
}

function createBackupFile(prefix: string): string {
  const dir = getBackupDir()
  mkdirSync(dir, { recursive: true })

  const filePath = ensureUniquePath(dir, `${prefix}${formatFileTimestamp()}.db`)
  backupDatabaseToFile(getDb(), filePath)
  return filePath
}

export function createManualBackup(): BackupResult {
  return { filePath: createBackupFile(MANUAL_BACKUP_PREFIX) }
}

export function createRestoreSafetyBackup(): string {
  return createBackupFile(RESTORE_BACKUP_PREFIX)
}

function cleanupAutoBackups(dir: string): void {
  try {
    const files = readdirSync(dir)
      .filter(
        (fileName) =>
          fileName.startsWith(AUTO_BACKUP_PREFIX) && fileName.endsWith('.db')
      )
      .sort()
      .reverse()

    for (const fileName of files.slice(30)) {
      try {
        unlinkSync(join(dir, fileName))
      } catch (error) {
        console.error('[backup] 清理旧自动备份失败', fileName, error)
      }
    }
  } catch (error) {
    console.error('[backup] 读取备份目录失败', error)
  }
}

export function runDailyBackup(): void {
  try {
    const config = getBackupConfig()
    if (!config.autoBackupEnabled) return

    const db = getDb()
    const today = todayString()
    if (getSetting(db, LAST_AUTO_BACKUP_DATE_KEY) === today) return

    mkdirSync(config.backupDir, { recursive: true })
    const filePath = join(
      config.backupDir,
      `${AUTO_BACKUP_PREFIX}${today}.db`
    )

    if (!existsSync(filePath)) {
      backupDatabaseToFile(db, filePath)
    }

    setSetting(db, LAST_AUTO_BACKUP_DATE_KEY, today)
    cleanupAutoBackups(config.backupDir)
  } catch (error) {
    console.error('[backup] 每日自动备份失败', error)
  }
}

export async function openBackupFolder(): Promise<void> {
  const dir = getBackupDir()
  mkdirSync(dir, { recursive: true })
  const error = await shell.openPath(dir)
  if (error) {
    throw new UserFacingError('无法打开备份文件夹')
  }
}

function validateBackupFile(filePath: string): void {
  let candidate: DatabaseSync | null = null

  try {
    candidate = new DatabaseSync(filePath, { readOnly: true })
    const integrity = candidate
      .prepare('PRAGMA integrity_check')
      .get() as unknown as Record<string, unknown>

    if (Object.values(integrity)[0] !== 'ok') {
      throw new UserFacingError('备份文件校验失败')
    }

    const tables = candidate
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as unknown as Array<{ name: string }>
    const tableNames = new Set(tables.map((table) => table.name))

    for (const required of ['categories', 'transactions', 'settings']) {
      if (!tableNames.has(required)) {
        throw new UserFacingError('这个文件不是黑马记账备份')
      }
    }
  } catch (error) {
    if (error instanceof UserFacingError) throw error
    throw new UserFacingError('无法读取这个备份文件，请确认它是有效的黑马记账备份')
  } finally {
    candidate?.close()
  }
}

export async function restoreFromBackup(): Promise<RestoreResult> {
  const backupDir = getBackupDir()
  const result = await dialog.showOpenDialog({
    title: '选择黑马记账备份',
    defaultPath: existsSync(backupDir) ? backupDir : app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: '黑马记账备份', extensions: ['db'] }]
  })

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, restored: false }
  }

  const sourcePath = result.filePaths[0]
  const dbPath = getDbPath()

  if (resolve(sourcePath) === resolve(dbPath)) {
    throw new UserFacingError('请选择备份文件，而不是当前正在使用的数据库文件')
  }

  validateBackupFile(sourcePath)
  const safetyPath = createRestoreSafetyBackup()

  try {
    closeDatabase()
    rmSync(`${dbPath}-wal`, { force: true })
    rmSync(`${dbPath}-shm`, { force: true })
    copyFileSync(sourcePath, dbPath)
    initDatabase()
    return { canceled: false, restored: true }
  } catch (error) {
    console.error('[backup] 恢复失败', error)

    try {
      closeDatabase()
      rmSync(`${dbPath}-wal`, { force: true })
      rmSync(`${dbPath}-shm`, { force: true })
      copyFileSync(safetyPath, dbPath)
      initDatabase()
    } catch (fallbackError) {
      console.error('[backup] 恢复安全备份也失败', fallbackError)
    }

    throw new UserFacingError('恢复失败，已尝试还原恢复前的数据')
  }
}
