'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LogIn, LogOut, Moon, Sun, UserPlus, Wrench, Plus } from 'lucide-react'
import { api, type Me } from '@/lib/api'
import { APP_NAME, ROLE_LABEL } from '@/lib/dorm'

type NavItem = { href: string; label: string }

// เมนูที่เห็นแตกต่างกันตาม role
function navFor(me: Me | null): NavItem[] {
  if (!me) return []
  const items: NavItem[] = [
    { href: '/dashboard', label: 'แดชบอร์ด' },
    { href: '/tickets', label: me.role === 'tenant' ? 'ใบแจ้งซ่อมของฉัน' : 'ใบแจ้งซ่อม' },
    { href: '/announcements', label: 'ประกาศ' },
  ]
  if (me.role !== 'admin') items.push({ href: '/dorm', label: 'หอพักของฉัน' })
  return items
}

export function SiteHeader() {
  const router = useRouter()
  const pathname = usePathname()
  const [me, setMe] = useState<Me | null>(null)
  const [checked, setChecked] = useState(false)
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('dormfix-theme')
    const isDark =
      saved === 'dark' ||
      (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.classList.toggle('light', !isDark)
    setDark(isDark)
  }, [])

  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
    localStorage.setItem('dormfix-theme', next ? 'dark' : 'light')
  }

  useEffect(() => {
    api<{ user: Me }>('/auth/me/')
      .then((d) => setMe(d.user))
      .catch(() => setMe(null))
      .finally(() => setChecked(true))
  }, [pathname])

  async function logout() {
    await api('/auth/logout/', { method: 'POST' })
    setMe(null)
    router.push('/')
    router.refresh()
  }

  const nav = navFor(me)
  const canReport = me?.role === 'tenant' && me.dormitory?.status === 'approved'

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Wrench className="size-5" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-foreground">
            {APP_NAME}
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            title={dark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            aria-label="สลับโหมดสี"
            className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            {dark ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4" />}
          </button>
          {canReport && (
            <Link
              href="/tickets/new"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-red-500/10 px-3.5 text-sm font-bold text-red-500 transition hover:bg-red-500/20"
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">แจ้งซ่อม</span>
            </Link>
          )}

          {checked && me ? (
            <>
              <Link
                href="/profile"
                title="โปรไฟล์ของฉัน"
                className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-2.5 text-sm font-medium transition hover:bg-muted"
              >
                {me.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={me.avatar} alt="Avatar" className="size-6 rounded-full object-cover" />
                ) : (
                  <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {me.username.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-28 truncate sm:inline">{me.username}</span>
                <span className="hidden rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground lg:inline">
                  {ROLE_LABEL[me.role]}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <LogOut className="size-4" />
                <span className="hidden md:inline">ออกจากระบบ</span>
              </button>
            </>
          ) : checked ? (
            <>
              <Link
                href="/register"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium transition hover:bg-muted"
              >
                <UserPlus className="size-4" />
                <span className="hidden sm:inline">สมัครสมาชิก</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                <LogIn className="size-4" />
                เข้าสู่ระบบ
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {/* เมนูสำหรับจอมือถือ */}
      {nav.length > 0 && (
        <nav className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 md:hidden">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                  active ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      )}
    </header>
  )
}
