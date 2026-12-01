'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { PageShell } from '@/components/page-shell'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { ROLE_LABEL, cardCls, inputCls, outlineBtnCls, primaryBtnCls } from '@/lib/dorm'

export default function ProfilePage() {
  const router = useRouter()
  const { me, loading, refresh } = useMe()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({ username: '', email: '', phone: '', room_number: '', old_password: '', password: '' })
  const [avatar, setAvatar] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
    if (me) {
      setForm((f) => ({ ...f, username: me.username, email: me.email, phone: me.phone, room_number: me.room_number }))
      setPreview(me.avatar)
    }
  }, [loading, me, router])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setMessage('')
    setError('')
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('username', form.username)
      fd.append('email', form.email)
      fd.append('phone', form.phone)
      if (me?.role === 'tenant') fd.append('room_number', form.room_number)
      if (form.password) {
        fd.append('password', form.password)
        fd.append('old_password', form.old_password)
      }
      if (avatar) fd.append('avatar', avatar)
      await api('/auth/update-profile/', { method: 'PATCH', form: fd })
      setForm((f) => ({ ...f, old_password: '', password: '' }))
      setAvatar(null)
      setMessage('บันทึกข้อมูลเรียบร้อยแล้ว')
      refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageShell title="โปรไฟล์ของฉัน" subtitle={me ? `${ROLE_LABEL[me.role]}${me.dormitory ? ' · ' + me.dormitory.name : ''}` : ''} narrow>
      <form onSubmit={save} className={`${cardCls} space-y-5`}>
        <div className="flex items-center gap-4">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Avatar" className="size-20 rounded-full border border-border object-cover" />
          ) : (
            <span className="grid size-20 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
              {me?.username.charAt(0).toUpperCase()}
            </span>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                setAvatar(f)
                setPreview(URL.createObjectURL(f))
              }
            }}
          />
          <button type="button" onClick={() => fileRef.current?.click()} className={outlineBtnCls}>
            อัปโหลดรูปใหม่
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">ชื่อผู้ใช้</label>
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">อีเมล</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold">เบอร์โทร</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </div>
          {me?.role === 'tenant' && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold">เลขห้อง</label>
              <input value={form.room_number} onChange={(e) => setForm({ ...form, room_number: e.target.value })} className={inputCls} />
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-semibold">เปลี่ยนรหัสผ่าน (เว้นว่างไว้ถ้าไม่ต้องการเปลี่ยน)</p>
          <input type="password" value={form.old_password} onChange={(e) => setForm({ ...form, old_password: e.target.value })} placeholder="รหัสผ่านเดิม" className={inputCls} />
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)" className={inputCls} />
        </div>

        {message && <p className="text-sm text-emerald-500">{message}</p>}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button type="submit" disabled={saving} className={primaryBtnCls}>
          {saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
        </button>
      </form>
    </PageShell>
  )
}
