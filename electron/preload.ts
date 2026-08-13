import { contextBridge } from 'electron'

export interface DesktopBridge {
  platform: NodeJS.Platform
  isDesktop: true
}

const desktop: DesktopBridge = Object.freeze({
  platform: process.platform,
  isDesktop: true
})

contextBridge.exposeInMainWorld('desktop', desktop)
