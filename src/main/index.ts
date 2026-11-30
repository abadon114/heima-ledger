import { app, BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'
import { runDailyBackup } from './backup'
import { closeDatabase, initDatabase } from './db'
import { registerIpcHandlers } from './ipc'

app.setName('黑马记账')

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: '黑马记账',
    backgroundColor: '#F6F6F4',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow = window

  window.on('ready-to-show', () => {
    window.show()
  })

  window.on('closed', () => {
    mainWindow = null
  })

  // 应用只需打开本地页面：禁止弹新窗口和跳转到其他地址。
  // 允许同地址刷新，否则“从备份恢复”后的页面重载会被拦截。
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== window.webContents.getURL()) {
      event.preventDefault()
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    app.setAppUserModelId('com.heima.ledger')

    try {
      initDatabase()
    } catch (error) {
      console.error('[db] 初始化失败', error)
      dialog.showErrorBox(
        '无法打开账本',
        '数据库初始化失败，请重启应用后再试。如果问题持续出现，请保留错误信息并联系开发者。'
      )
      app.quit()
      return
    }

    registerIpcHandlers()
    createWindow()

    // 窗口先显示，再做每日自动备份，避免拖慢启动。
    setTimeout(() => {
      runDailyBackup()
    }, 1500)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  closeDatabase()
})
