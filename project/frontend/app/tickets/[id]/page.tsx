'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Building2, Check, Loader2, MapPin, Trash2, User, Wrench } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { StatusBadge } from '@/components/status-badge'
import { ImagePicker } from '@/components/image-picker'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import {
  ROLE_LABEL,
  STATUS_META,
  STATUS_ORDER,
  cardCls,
  formatDate,
  inputCls,
  outlineBtnCls,
  primaryBtnCls,
  textareaCls,
  type TicketStatus,
} from '@/lib/dorm'

type Img = { id: number; url: string }
type Comment = {
  id: number
  user: string
  role: string
  message: string
  kind: 'comment' | 'status'
  created_at: string
  images: Img[]
}
type Ticket = {
  id: number
  code: string
  title: string
  description: string
  category_label: string
  status: TicketStatus
  priority: 'normal' | 'urgent'
  room_number: string
  technician_info: string
  dormitory: { id: number; name: string }
  reporter: string
  created_at: string
  updated_at: string
  images: Img[]
  comments: Comment[]
  can_manage: boolean
  can_cancel: boolean
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { me, loading } = useMe()
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [error, setError] = useState('')
  const [tech, setTech] = useState('')
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [zoom, setZoom] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
  }, [loading, me, router])

  const load = useCallback(async () => {
    try {
      const t = await api<Ticket>(`/tickets/${id}/`)
      setTicket(t)
      setTech(t.technician_info)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ')
    }
  }, [id])

  useEffect(() => {
    if (me) load()
  }, [me, load])

  async function update(patch: Record<string, string>) {
    const t = await api<Ticket>(`/tickets/${id}/`, { method: 'PATCH', json: patch })
    setTicket(t)
  }

  async function cancelTicket() {
    if (!confirm('ต้องการยกเลิกใบแจ้งซ่อมนี้ใช่ไหม? ข้อมูลและรูปภาพของใบงานนี้จะถูกลบออก')) return
    setCancelling(true)
    setError('')
    try {
      await api(`/tickets/${id}/`, { method: 'DELETE' })
      router.push('/tickets')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ยกเลิกใบแจ้งซ่อมไม่สำเร็จ')
      setCancelling(false)
    }
  }

  async function sendComment(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    try {
      const fd = new FormData()
      fd.append('message', message)
      files.forEach((f) => fd.append('images', f))
      const t = await api<Ticket>(`/tickets/${id}/comments/`, { method: 'POST', form: fd })
      setTicket(t)
      setMessage('')
      setFiles([])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งความคิดเห็นไม่สำเร็จ')
    } finally {
      setSending(false)
    }
  }

  if (error && !ticket) {
    return (
      <PageShell title="ไม่พบใบแจ้งซ่อม">
        <p className="text-sm text-red-500">{error}</p>
        <Link href="/tickets" className={outlineBtnCls}>
          <ArrowLeft className="size-4" /> กลับไปรายการ
        </Link>
      </PageShell>
    )
  }
  if (!ticket) {
    return (
      <PageShell title="กำลังโหลด...">
        <div className="grid place-items-center py-20 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      </PageShell>
    )
  }

  const stepIndex = STATUS_ORDER.indexOf(ticket.status)

  return (
    <PageShell
      title={ticket.title}
      subtitle={`ใบงาน #${ticket.code} · แจ้งเมื่อ ${formatDate(ticket.created_at)}`}
      action={
        <Link href="/tickets" className={outlineBtnCls}>
          <ArrowLeft className="size-4" /> กลับไปรายการ
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* ไทม์ไลน์สถานะ 3 ขั้น */}
          <div className={cardCls}>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={ticket.status} />
              {ticket.priority === 'urgent' && ticket.status !== 'done' && (
                <span className="rounded-full bg-red-500 px-2.5 py-0.5 text-xs font-bold text-white">เร่งด่วน</span>
              )}
            </div>
            <div className="mt-5 flex items-center">
              {STATUS_ORDER.map((s, i) => (
                <div key={s} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`grid size-9 place-items-center rounded-full text-sm font-bold text-white ${
                        i <= stepIndex ? STATUS_META[ticket.status].bar : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {i < stepIndex ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className={`text-center text-[11px] ${i <= stepIndex ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>
                      {STATUS_META[s].label}
                    </span>
                  </div>
                  {i < STATUS_ORDER.length - 1 && (
                    <div className={`mx-2 mb-5 h-1 flex-1 rounded-full ${i < stepIndex ? STATUS_META[ticket.status].bar : 'bg-muted'}`} />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* รายละเอียด + รูป */}
          <div className={`${cardCls} space-y-4`}>
            <h2 className="font-bold text-foreground">รายละเอียดอาการ</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {ticket.description || 'ไม่ได้ระบุรายละเอียดเพิ่มเติม'}
            </p>
            {ticket.images.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {ticket.images.map((img) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={img.id} src={img.url} alt="รูปจุดที่พัง" onClick={() => setZoom(img.url)} className="size-28 cursor-zoom-in rounded-xl border border-border object-cover" />
                ))}
              </div>
            )}
          </div>

          {/* ประวัติ + คอมเมนต์ */}
          <div className={`${cardCls} space-y-4`}>
            <h2 className="font-bold text-foreground">ประวัติการอัปเดต & ความคิดเห็น</h2>
            {ticket.comments.length === 0 && <p className="text-sm text-muted-foreground">ยังไม่มีการอัปเดต</p>}
            <div className="space-y-3">
              {ticket.comments.map((c) =>
                c.kind === 'status' ? (
                  <div key={c.id} className="flex items-start gap-3 rounded-xl bg-muted/50 px-4 py-2.5 text-sm">
                    <Wrench className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      <p className="text-foreground">
                        <b>{c.user}</b> · {c.message}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDate(c.created_at)}</p>
                    </div>
                  </div>
                ) : (
                  <div key={c.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <b className="text-foreground">{c.user}</b>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">{ROLE_LABEL[c.role]}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{c.message}</p>
                    {c.images.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {c.images.map((img) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={img.id} src={img.url} alt="" onClick={() => setZoom(img.url)} className="size-24 cursor-zoom-in rounded-lg border border-border object-cover" />
                        ))}
                      </div>
                    )}
                  </div>
                ),
              )}
            </div>

            <form onSubmit={sendComment} className="space-y-3 border-t border-border pt-4">
              <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={ticket.can_manage ? 'แจ้งความคืบหน้า / แนบรูปหลังซ่อมเสร็จ...' : 'เพิ่มความคิดเห็นหรือข้อมูลเพิ่มเติม...'} className={textareaCls} />
              <ImagePicker files={files} onChange={setFiles} label="แนบรูป" />
              {error && <p className="text-sm text-red-500">{error}</p>}
              <button type="submit" disabled={sending || (!message.trim() && files.length === 0)} className={primaryBtnCls}>
                {sending ? 'กำลังส่ง...' : 'ส่งความคิดเห็น'}
              </button>
            </form>
          </div>
        </div>

        {/* แถบข้อมูลด้านขวา */}
        <aside className="space-y-6">
          <div className={`${cardCls} space-y-3 text-sm`}>
            <h2 className="font-bold text-foreground">ข้อมูลใบงาน</h2>
            <p className="flex items-center gap-2 text-muted-foreground"><Building2 className="size-4" /> {ticket.dormitory.name}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="size-4" /> ห้อง {ticket.room_number}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><User className="size-4" /> แจ้งโดย {ticket.reporter}</p>
            <p className="text-muted-foreground">หมวด: {ticket.category_label}</p>
            <p className="text-muted-foreground">อัปเดตล่าสุด: {formatDate(ticket.updated_at)}</p>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="text-xs font-semibold text-muted-foreground">ช่าง / เวลานัดซ่อม</p>
              <p className="mt-1 text-foreground">{ticket.technician_info || 'ยังไม่มีข้อมูลช่าง'}</p>
            </div>
          </div>

          {/* ปุ่มยกเลิกใบแจ้งซ่อมสำหรับลูกหอ (แสดงเฉพาะตอนสถานะยังเป็น "รอตรวจสอบ") */}
          {ticket.can_cancel && (
            <div className={`${cardCls} space-y-2.5 border-red-500/30`}>
              <button
                type="button"
                onClick={cancelTicket}
                disabled={cancelling}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 text-sm font-semibold text-red-500 transition hover:bg-red-500/20 disabled:opacity-50"
              >
                <Trash2 className="size-4" />
                {cancelling ? 'กำลังยกเลิก...' : 'ยกเลิกใบแจ้งซ่อมนี้'}
              </button>
              <p className="text-center text-xs text-muted-foreground">
                ยกเลิกได้เฉพาะตอนสถานะยังเป็น "รอตรวจสอบ" เท่านั้น
              </p>
            </div>
          )}

          {/* ส่วนควบคุมของเจ้าของหอ / แอดมิน */}
          {ticket.can_manage && (
            <div className={`${cardCls} space-y-4`}>
              <h2 className="font-bold text-foreground">จัดการใบงาน (เจ้าของหอ)</h2>
              <div className="space-y-2">
                {STATUS_ORDER.map((s) => (
                  <button
                    key={s}
                    onClick={() => update({ status: s })}
                    disabled={ticket.status === s}
                    className={`w-full rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition disabled:opacity-100 ${
                      ticket.status === s ? STATUS_META[s].badge : 'border-border hover:bg-muted'
                    }`}
                  >
                    {STATUS_META[s].emoji} {STATUS_META[s].label}
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground">ข้อมูลช่าง / เวลานัดเข้าซ่อม</label>
                <input value={tech} onChange={(e) => setTech(e.target.value)} placeholder="เช่น ช่างสมศักดิ์ 081-xxx-xxxx พรุ่งนี้ 14:00" className={inputCls} />
                <button onClick={() => update({ technician_info: tech })} className={outlineBtnCls}>
                  บันทึกข้อมูลช่าง
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {zoom && (
        <div onClick={() => setZoom(null)} className="fixed inset-0 z-50 grid cursor-zoom-out place-items-center bg-black/80 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
    </PageShell>
  )
}
