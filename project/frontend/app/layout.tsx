import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DormFix — ระบบแจ้งซ่อมและบริหารหอพักออนไลน์',
  description:
    'DormFix แพลตฟอร์มกลางสำหรับหอพัก เจ้าของหอสร้างหอพักของตัวเอง ลูกหอเข้าร่วมด้วยรหัสหอ แจ้งซ่อม ติดตามสถานะ และรับประกาศในที่เดียว',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: '#2563eb',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="th" className="bg-background">
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
