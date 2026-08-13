interface DesktopBridge {
  platform: string
  isDesktop: true
  getApiBaseUrl(): Promise<string | null>
  setApiBaseUrl(value: string): Promise<string>
}

interface Window {
  desktop?: DesktopBridge
}
