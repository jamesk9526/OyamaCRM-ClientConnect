import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Oyama Client Connect',
  description: 'Secure client care management for pregnancy care organizations'
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
