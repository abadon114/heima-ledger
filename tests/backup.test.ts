import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { backupDatabaseToFile } from '../src/main/db/backup'

describe('数据库备份', () => {
  const tempDirs: string[] = []

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('用 VACUUM INTO 生成可读的完整备份', () => {
    const dir = mkdtempSync(join(tmpdir(), 'heima-backup-'))
    tempDirs.push(dir)

    const sourcePath = join(dir, 'source.db')
    const backupPath = join(dir, 'backup.db')
    const db = new DatabaseSync(sourcePath)

    try {
      db.exec('CREATE TABLE sample (id INTEGER PRIMARY KEY, name TEXT)')
      db.prepare('INSERT INTO sample (name) VALUES (?)').run('测试数据')

      backupDatabaseToFile(db, backupPath)
      expect(existsSync(backupPath)).toBe(true)

      const backup = new DatabaseSync(backupPath, { readOnly: true })
      try {
        const row = backup
          .prepare('SELECT name FROM sample LIMIT 1')
          .get() as unknown as { name: string }
        expect(row.name).toBe('测试数据')
      } finally {
        backup.close()
      }

      expect(() => backupDatabaseToFile(db, backupPath)).toThrow('备份文件已存在')
    } finally {
      db.close()
    }
  })
})
