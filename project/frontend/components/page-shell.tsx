'use client'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

// โครงหน้ามาตรฐานของหน้าหลังล็อกอิน: Header + หัวข้อ + เนื้อหา + Footer
export function PageShell({
  title,
  subtitle,
  action,
  children,
  narrow = false,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
  narrow?: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col bg-secondary/40">
      <SiteHeader />
      <main className={`mx-auto w-full flex-1 space-y-6 px-4 py-8 ${narrow ? 'max-w-3xl' : 'max-w-6xl'}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
