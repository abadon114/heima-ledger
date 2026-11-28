import { existsSync } from 'node:fs'
import type { Db } from './schema'

/**
 * 使用 SQLite 的 VACUUM INTO 生成一个完整、一致的数据库备份。
 * 目标文件必须不存在，调用方负责生成唯一文件名。
 */
export function backupDatabaseToFile(db: Db, destPath: string): void {
  if (existsSync(destPath)) {
    throw new Error('备份文件已存在')
  }

  const escaped = destPath.replace(/'/g, "''")
  db.exec(`VACUUM INTO '${escaped}'`)
}
