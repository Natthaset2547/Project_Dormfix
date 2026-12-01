import Link from 'next/link'
import { Wrench } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Wrench className="size-4" />
          </span>
          <span className="font-display text-lg font-bold text-foreground">DormFix</span>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          ระบบแจ้งซ่อมและประกาศข่าวสารออนไลน์สำหรับหอพัก · ง่าย โปร่งใส ติดตามได้ทุกขั้นตอน
        </p>
        <nav className="flex items-center gap-4 text-xs text-muted-foreground">
          <Link href="/login" className="transition hover:text-foreground">
            เข้าสู่ระบบ
          </Link>
          <Link href="/register" className="transition hover:text-foreground">
            สมัครสมาชิก
          </Link>
        </nav>
      </div>
    </footer>
  )
}
