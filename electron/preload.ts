import { contextBridge, ipcRenderer } from 'electron'

export interface DesktopBridge {
  platform: NodeJS.Platform
  isDesktop: true
  getApiBaseUrl(): Promise<string | null>
  setApiBaseUrl(value: string): Promise<string>
}

const desktop: DesktopBridge = Object.freeze({
  platform: process.platform,
  isDesktop: true,
  getApiBaseUrl: () => ipcRenderer.invoke('desktop-config:get-api-url') as Promise<string | null>,
  setApiBaseUrl: (value) => ipcRenderer.invoke('desktop-config:set-api-url', value) as Promise<string>
})

contextBridge.exposeInMainWorld('desktop', desktop)
