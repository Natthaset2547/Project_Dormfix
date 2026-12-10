'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Trash2 } from 'lucide-react'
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

  // สถานะสำหรับส่วนลบบัญชี
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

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

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault()
    setDeleteError('')
    if (!deletePassword) {
      setDeleteError('กรุณากรอกรหัสผ่านปัจจุบันเพื่อยืนยัน')
      return
    }
    const warningText =
      me?.role === 'owner'
        ? 'ยืนยันการลบบัญชีเจ้าของหอ?\nหอพัก ประกาศ และใบแจ้งซ่อมทั้งหมดของหอนี้จะถูกลบอย่างถาวร (ไม่สามารถกู้คืนได้)'
        : me?.role === 'admin'
          ? 'ยืนยันการลบบัญชีแอดมินของคุณ?\nคุณจะออกจากระบบและไม่สามารถใช้บัญชีนี้เข้าสู่ระบบได้อีก'
          : 'ยืนยันการลบบัญชีของคุณ?\nข้อมูลส่วนตัวและประวัติใบแจ้งซ่อมทั้งหมดจะถูกลบอย่างถาวร (ไม่สามารถกู้คืนได้)'
    if (!confirm(warningText)) return

    setDeleting(true)
    try {
      await api('/auth/delete-account/', { method: 'POST', json: { password: deletePassword } })
      router.push('/')
      router.refresh()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'ลบบัญชีไม่สำเร็จ')
      setDeleting(false)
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

      {/* ส่วนลบบัญชีถาวร (รองรับทุกบทบาท — แอดมินลบตัวเองได้เฉพาะเมื่อมีแอดมินมากกว่า 1 คน) */}
      {me && (
        <div className={`${cardCls} space-y-4 border-red-500/35`}>
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-500/12 text-red-500">
              <AlertTriangle className="size-5" />
            </span>
            <div>
              <h2 className="font-bold text-red-500">ลบบัญชีผู้ใช้งาน</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {me.role === 'owner'
                  ? 'การลบบัญชีเจ้าของหอจะลบหอพัก ประกาศ และใบแจ้งซ่อมทั้งหมดของหอนี้ถาวร (บัญชีลูกหอจะไม่ถูกลบ แค่หลุดออกจากหอพักนี้)'
                  : me.role === 'admin'
                    ? 'แอดมินสามารถลบบัญชีของตัวเองได้เมื่อมีแอดมินคนอื่นเหลืออยู่ในระบบอย่างน้อย 1 คน'
                    : 'การลบบัญชีจะลบข้อมูลส่วนตัวและประวัติใบแจ้งซ่อมทั้งหมดของคุณอย่างถาวร ไม่สามารถกู้คืนได้'}
              </p>
            </div>
          </div>

          {me.role === 'admin' && me.can_delete_account === false ? (
            <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
              🔒 บัญชีนี้เป็นแอดมินคนสุดท้ายของระบบ จึงไม่สามารถลบบัญชีได้ (หากต้องการลบ กรุณาเพิ่มแอดมินสำรองที่หน้าแดชบอร์ดก่อน)
            </p>
          ) : (
            <form onSubmit={handleDeleteAccount} className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => {
                    setDeletePassword(e.target.value)
                    setDeleteError('')
                  }}
                  placeholder="กรอกรหัสผ่านปัจจุบันเพื่อยืนยัน"
                  className={inputCls}
                />
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-5 text-sm font-semibold text-red-500 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  <Trash2 className="size-4" />
                  {deleting ? 'กำลังลบบัญชี...' : 'ลบบัญชีถาวร'}
                </button>
              </div>
              {deleteError && <p className="text-sm text-red-500">{deleteError}</p>}
            </form>
          )}
        </div>
      )}
    </PageShell>
  )
}
