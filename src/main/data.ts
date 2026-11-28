import { app, dialog, shell } from 'electron'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { todayString } from '../shared/date'
import type { ExportCsvInput, ExportCsvResult } from '../shared/types'
import { getDb } from './db'
import { buildCsv, queryExportRows } from './db/export'
import { UserFacingError } from './errors'

export async function openDataFolder(): Promise<void> {
  const error = await shell.openPath(app.getPath('userData'))
  if (error) {
    throw new UserFacingError('无法打开数据文件夹')
  }
}

export async function exportTransactionsCsv(
  input: ExportCsvInput
): Promise<ExportCsvResult> {
  const rows = queryExportRows(getDb(), input)
  const csv = buildCsv(rows)

  const defaultFileName =
    input.scope === 'month' && input.month
      ? `黑马记账-${input.month}.csv`
      : `黑马记账-全部流水-${todayString()}.csv`

  const defaultDir = existsSync(app.getPath('downloads'))
    ? app.getPath('downloads')
    : app.getPath('documents')

  const result = await dialog.showSaveDialog({
    title: '导出流水',
    defaultPath: join(defaultDir, defaultFileName),
    filters: [{ name: 'CSV 表格', extensions: ['csv'] }]
  })

  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: null, count: rows.length }
  }

  const filePath = result.filePath.toLowerCase().endsWith('.csv')
    ? result.filePath
    : `${result.filePath}.csv`

  try {
    writeFileSync(filePath, csv, 'utf8')
  } catch (error) {
    console.error('[export] 写入 CSV 失败', error)
    throw new UserFacingError('导出失败，请稍后重试')
  }

  return { canceled: false, filePath, count: rows.length }
}
