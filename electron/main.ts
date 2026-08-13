import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

interface DesktopConfig { apiBaseUrl: string }

function configPath(): string {
  return path.join(app.getPath('userData'), 'config.json')
}

function normalizeApiUrl(value: string): string {
  const url = new URL(value.trim())
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new Error('The API address must use HTTPS (HTTP is allowed only for localhost)')
  }
  url.pathname = `${url.pathname.replace(/\/$/, '') || '/api'}`
  return url.toString().replace(/\/$/, '')
}

async function readDesktopConfig(): Promise<DesktopConfig | null> {
  try {
    const parsed = JSON.parse(await readFile(configPath(), 'utf8')) as Partial<DesktopConfig>
    return parsed.apiBaseUrl ? { apiBaseUrl: normalizeApiUrl(parsed.apiBaseUrl) } : null
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
    if (code === 'ENOENT') return null
    throw error
  }
}

async function writeDesktopConfig(apiBaseUrl: string): Promise<string> {
  const normalized = normalizeApiUrl(apiBaseUrl)
  const target = configPath()
  const temporary = `${target}.tmp`
  await writeFile(temporary, `${JSON.stringify({ apiBaseUrl: normalized }, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  await rename(temporary, target)
  return normalized
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 920,
    minHeight: 640,
    show: false,
    backgroundColor: '#f5f7f6',
    icon: path.join(__dirname, '../../build/icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.once('ready-to-show', () => window.show())
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  void window.loadFile(path.join(__dirname, '../../out/index.html'))
}

void app.whenReady().then(() => {
  ipcMain.handle('desktop-config:get-api-url', async () => (await readDesktopConfig())?.apiBaseUrl ?? null)
  ipcMain.handle('desktop-config:set-api-url', async (_event, value: unknown) => {
    if (typeof value !== 'string') throw new Error('API address must be text')
    return writeDesktopConfig(value)
  })
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
