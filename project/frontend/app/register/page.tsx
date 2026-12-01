'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Building2, Users, Wrench } from 'lucide-react'
import { api } from '@/lib/api'
import { inputCls, primaryBtnCls } from '@/lib/dorm'

function RegisterForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [role, setRole] = useState<'owner' | 'tenant'>(params.get('role') === 'owner' ? 'owner' : 'tenant')
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    phone: '',
    dorm_name: '',
    dorm_address: '',
    join_code: params.get('code') ?? '',
    room_number: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/register/', { method: 'POST', json: { ...form, role } })
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สมัครสมาชิกไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  const roleBtn = (value: 'owner' | 'tenant', label: string, Icon: typeof Users) => (
    <button
      type="button"
      onClick={() => setRole(value)}
      className={`flex flex-1 flex-col items-center gap-1 rounded-xl border p-3 text-sm font-semibold transition ${
        role === value
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-border text-muted-foreground hover:bg-muted'
      }`}
    >
      <Icon className="size-5" />
      {label}
    </button>
  )

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary/60 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-xl">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Wrench className="size-5" />
          </span>
          <span className="font-display text-xl font-bold text-foreground">DormFix</span>
        </Link>
        <h1 className="mb-5 text-center font-display text-2xl font-bold text-foreground">สมัครสมาชิก</h1>

        <div className="mb-5 flex gap-3">
          {roleBtn('tenant', 'ฉันเป็นลูกหอ', Users)}
          {roleBtn('owner', 'ฉันเป็นเจ้าของหอ', Building2)}
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <input required value={form.username} onChange={set('username')} placeholder="ชื่อผู้ใช้" className={inputCls} />
          <input required type="email" value={form.email} onChange={set('email')} placeholder="อีเมล" className={inputCls} />
          <input required minLength={8} type="password" value={form.password} onChange={set('password')} placeholder="รหัสผ่านอย่างน้อย 8 ตัวอักษร" className={inputCls} />
          <input value={form.phone} onChange={set('phone')} placeholder="เบอร์โทร (ไม่บังคับ)" className={inputCls} />

          {role === 'owner' ? (
            <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">ข้อมูลหอพักของคุณ</p>
              <input required value={form.dorm_name} onChange={set('dorm_name')} placeholder="ชื่อหอพัก เช่น หอพักสุขใจ" className={inputCls} />
              <input value={form.dorm_address} onChange={set('dorm_address')} placeholder="ที่อยู่หอพัก" className={inputCls} />
              <p className="text-xs text-muted-foreground">
                หลังสมัคร หอพักจะอยู่ในสถานะ "รออนุมัติ" จนกว่าแอดมินระบบกลางจะอนุมัติ
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">
                เข้าร่วมหอพัก (กรอกตอนนี้หรือกรอกทีหลังก็ได้)
              </p>
              <input value={form.join_code} onChange={set('join_code')} placeholder="รหัสเข้าหอ เช่น DF-7K2QX9" className={inputCls} />
              <input value={form.room_number} onChange={set('room_number')} placeholder="เลขห้องของคุณ เช่น A101" className={inputCls} />
            </div>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" disabled={loading} className={`${primaryBtnCls} h-11 w-full`}>
            {loading ? 'กำลังสมัครสมาชิก...' : 'สมัครสมาชิก'}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          มีบัญชีแล้ว?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </main>
  )
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  )
}
