'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Wrench } from 'lucide-react'
import { api } from '@/lib/api'
import { inputCls, primaryBtnCls } from '@/lib/dorm'

// บัญชีทดสอบ (สร้างจาก python manage.py seed_demo) — กดเพื่อกรอกให้อัตโนมัติ ใช้ตอนพรีเซนต์
const DEMO_ACCOUNTS = [
  { label: 'แอดมินกลาง', username: 'dormadmin', password: 'Admin12345' },
  { label: 'เจ้าของหอสุขใจ', username: 'owner_sukjai', password: 'Dorm12345' },
  { label: 'เจ้าของกรีนวิว', username: 'owner_greenview', password: 'Dorm12345' },
  { label: 'ลูกหอ (A101)', username: 'tenant_somchai', password: 'Dorm12345' },
  { label: 'ลูกหอ (B201)', username: 'tenant_nat', password: 'Dorm12345' },
]

export default function LoginPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/login/', { method: 'POST', json: { identifier, password } })
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-secondary/60 px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Wrench className="size-5" />
          </span>
          <span className="font-display text-xl font-bold text-foreground">DormFix</span>
        </Link>

        <div className="rounded-3xl border border-border bg-card p-8 shadow-xl shadow-primary/5">
          <h1 className="mb-6 text-center font-display text-2xl font-bold text-foreground">เข้าสู่ระบบ</h1>
          <form onSubmit={onSubmit} className="space-y-4">
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="อีเมล หรือ ชื่อผู้ใช้งาน"
              autoComplete="username"
              required
              className={inputCls}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="รหัสผ่าน"
              autoComplete="current-password"
              required
              className={inputCls}
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="submit" disabled={loading} className={`${primaryBtnCls} h-11 w-full`}>
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            ยังไม่มีบัญชี?{' '}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              สมัครสมาชิก
            </Link>
          </p>
        </div>

        <div className="mt-5 rounded-2xl border border-dashed border-border bg-card/60 p-4">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            🧪 บัญชีทดสอบ (กดเพื่อกรอกให้อัตโนมัติ)
          </p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.username}
                type="button"
                onClick={() => {
                  setIdentifier(a.username)
                  setPassword(a.password)
                }}
                className="rounded-full border border-border bg-background px-3 py-1 text-xs transition hover:bg-muted"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
