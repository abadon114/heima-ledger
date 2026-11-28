import { DatabaseSync } from 'node:sqlite'
import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { runMigrations, type Db } from './schema'
import { seedCategories } from './seed-categories'

let database: Db | null = null

export function getDbPath(): string {
  return join(app.getPath('userData'), 'heima-ledger.db')
}

export function initDatabase(): Db {
  if (database) return database

  const dbPath = getDbPath()
  mkdirSync(dirname(dbPath), { recursive: true })

  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA synchronous = NORMAL')

  runMigrations(db)
  seedCategories(db)

  database = db
  console.info(`[db] 账本数据库：${dbPath}`)
  return db
}

export function getDb(): Db {
  if (!database) {
    throw new Error('数据库尚未初始化')
  }
  return database
}

export function closeDatabase(): void {
  if (!database) return
  database.close()
  database = null
}
