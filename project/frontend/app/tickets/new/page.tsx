'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { PageShell } from '@/components/page-shell'
import { ImagePicker } from '@/components/image-picker'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { CATEGORIES, cardCls, inputCls, primaryBtnCls, textareaCls } from '@/lib/dorm'

export default function NewTicketPage() {
  const router = useRouter()
  const { me, loading } = useMe()
  const [form, setForm] = useState({ room_number: '', category: 'electric', title: '', description: '' })
  const [urgent, setUrgent] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
    if (me?.room_number) setForm((f) => (f.room_number ? f : { ...f, room_number: me.room_number }))
  }, [loading, me, router])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => fd.append(k, v))
      fd.append('priority', urgent ? 'urgent' : 'normal')
      files.forEach((f) => fd.append('images', f))
      const ticket = await api<{ id: number }>('/tickets/', { method: 'POST', form: fd })
      router.push(`/tickets/${ticket.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'แจ้งซ่อมไม่สำเร็จ')
    } finally {
      setSending(false)
    }
  }

  const notReady = me && (me.role !== 'tenant' || !me.dormitory)

  return (
    <PageShell title="แจ้งซ่อม / แจ้งปัญหาห้องพัก" subtitle="กรอกรายละเอียดและแนบรูปจุดที่พัง เจ้าของหอจะได้รับเรื่องทันที" narrow>
      {notReady ? (
        <div className={`${cardCls} text-center`}>
          <p className="text-sm text-muted-foreground">
            เฉพาะลูกหอที่เข้าร่วมหอพักแล้วเท่านั้นที่แจ้งซ่อมได้
          </p>
          <Link href="/dashboard" className={`${primaryBtnCls} mt-4`}>
            กลับไปแดชบอร์ด
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className={`${cardCls} space-y-5`}>
          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">หมวดปัญหา</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setForm({ ...form, category: c.value })}
                  className={`rounded-full border px-4 py-1.5 text-sm transition ${
                    form.category === c.value
                      ? 'border-primary bg-primary/10 font-bold text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-foreground">เลขห้อง</label>
              <input required value={form.room_number} onChange={(e) => setForm({ ...form, room_number: e.target.value })} placeholder="เช่น A101" className={inputCls} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-foreground">หัวข้อปัญหา</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="เช่น แอร์ไม่เย็น มีน้ำหยด" className={inputCls} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-foreground">รายละเอียดอาการ</label>
            <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="อธิบายอาการ เกิดขึ้นตั้งแต่เมื่อไหร่ ฯลฯ" className={textareaCls} />
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">รูปจุดที่พัง (ไม่เกิน 10 รูป)</p>
            <ImagePicker files={files} onChange={setFiles} />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="size-4 accent-red-500" />
            <span>🚨 เป็นเรื่องเร่งด่วน (เช่น น้ำท่วมห้อง ไฟช็อต)</span>
          </label>

          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" disabled={sending} className={`${primaryBtnCls} h-11 w-full`}>
            {sending ? 'กำลังส่งเรื่อง...' : 'ส่งใบแจ้งซ่อม'}
          </button>
        </form>
      )}
    </PageShell>
  )
}
