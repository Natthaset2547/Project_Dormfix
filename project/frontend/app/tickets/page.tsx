'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { TicketCard, type TicketSummary } from '@/components/ticket-card'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { CATEGORIES, STATUS_META, STATUS_ORDER, inputCls, primaryBtnCls } from '@/lib/dorm'

function TicketsView() {
  const router = useRouter()
  const params = useSearchParams()
  const { me, loading } = useMe()
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [category, setCategory] = useState('')
  const [dorm, setDorm] = useState('')
  const [q, setQ] = useState('')
  const [dorms, setDorms] = useState<{ id: number; name: string }[]>([])
  const [tickets, setTickets] = useState<TicketSummary[]>([])
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
  }, [loading, me, router])

  useEffect(() => {
    if (me?.role === 'admin') api<{ id: number; name: string }[]>('/dorms/').then(setDorms).catch(() => {})
  }, [me])

  const load = useCallback(async () => {
    if (!me) return
    setBusy(true)
    const qs = new URLSearchParams()
    if (status) qs.set('status', status)
    if (category) qs.set('category', category)
    if (dorm) qs.set('dorm', dorm)
    if (q.trim()) qs.set('q', q.trim())
    try {
      setTickets(await api<TicketSummary[]>(`/tickets/?${qs.toString()}`))
    } finally {
      setBusy(false)
    }
  }, [me, status, category, dorm, q])

  // โหลดใหม่ทุกครั้งที่เปลี่ยนตัวกรอง (หน่วงเวลาเล็กน้อยตอนพิมพ์ค้นหา)
  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  const canReport = me?.role === 'tenant' && me.dormitory?.status === 'approved'

  return (
    <PageShell
      title={me?.role === 'tenant' ? 'ใบแจ้งซ่อมของฉัน' : 'ใบแจ้งซ่อมทั้งหมด'}
      subtitle={
        me?.role === 'admin'
          ? 'ใบแจ้งซ่อมจากทุกหอพักในระบบ'
          : me?.role === 'owner'
            ? `ใบแจ้งซ่อมของ ${me.dormitory?.name ?? 'หอพักของคุณ'}`
            : 'ติดตามสถานะการซ่อมของห้องคุณ'
      }
      action={
        canReport ? (
          <Link href="/tickets/new" className={primaryBtnCls}>
            + แจ้งซ่อมใหม่
          </Link>
        ) : undefined
      }
    >
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* ตัวกรองด้านซ้าย */}
        <aside className="h-fit space-y-5 rounded-2xl border border-border bg-card p-5">
          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">ค้นหา</p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="เลขห้อง / FIX-0005 / อาการ"
                className={`${inputCls} pl-9`}
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">สถานะ</p>
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => setStatus('')}
                className={`rounded-lg px-3 py-2 text-left text-sm transition ${status === '' ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-muted'}`}
              >
                ทั้งหมด
              </button>
              {STATUS_ORDER.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`rounded-lg px-3 py-2 text-left text-sm transition ${status === s ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-muted'}`}
                >
                  {STATUS_META[s].emoji} {STATUS_META[s].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">หมวดงานซ่อม</p>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              <option value="">ทุกหมวด</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.icon} {c.label}
                </option>
              ))}
            </select>
          </div>

          {me?.role === 'admin' && (
            <div>
              <p className="mb-2 text-xs font-semibold text-muted-foreground">หอพัก</p>
              <select value={dorm} onChange={(e) => setDorm(e.target.value)} className={inputCls}>
                <option value="">ทุกหอพัก</option>
                {dorms.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </aside>

        {/* รายการใบแจ้งซ่อม */}
        <section>
          {busy && tickets.length === 0 ? (
            <div className="grid place-items-center py-20 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : tickets.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
              ไม่พบใบแจ้งซ่อมตามเงื่อนไขที่เลือก
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">พบ {tickets.length} รายการ</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {tickets.map((t) => (
                  <TicketCard key={t.id} ticket={t} showDorm={me?.role === 'admin'} />
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </PageShell>
  )
}

export default function TicketsPage() {
  return (
    <Suspense>
      <TicketsView />
    </Suspense>
  )
}
