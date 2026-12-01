'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Building2, Check, Clock, Copy, Loader2, Users, Wrench, AlertTriangle } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { JoinDormForm } from '@/components/join-dorm-form'
import { TicketCard, type TicketSummary } from '@/components/ticket-card'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { DORM_STATUS_META, STATUS_META, cardCls, outlineBtnCls, primaryBtnCls } from '@/lib/dorm'

type Stats = {
  role: string
  tickets: { total: number; pending: number; in_progress: number; done: number; urgent: number }
  by_category: { category: string; label: string; count: number }[]
  dorms?: { total: number; pending: number; approved: number; suspended: number }
  users?: { owners: number; tenants: number; total: number }
  tenant_count?: number
}

type DormRow = {
  id: number
  name: string
  owner: string
  owner_email: string
  status: string
  tenant_count: number
  ticket_count: number
  join_code: string
}

export default function DashboardPage() {
  const router = useRouter()
  const { me, loading, refresh } = useMe()
  const [stats, setStats] = useState<Stats | null>(null)
  const [recent, setRecent] = useState<TicketSummary[]>([])
  const [dorms, setDorms] = useState<DormRow[]>([])
  const [dormInfo, setDormInfo] = useState<{ join_code?: string } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
  }, [loading, me, router])

  const load = useCallback(async () => {
    if (!me) return
    const [s, t] = await Promise.all([api<Stats>('/stats/'), api<TicketSummary[]>('/tickets/')])
    setStats(s)
    setRecent(t.slice(0, 6))
    if (me.role === 'admin') setDorms(await api<DormRow[]>('/dorms/'))
    if (me.role === 'owner') {
      const d = await api<{ dormitory: { join_code?: string } | null }>('/dorm/me/')
      setDormInfo(d.dormitory)
    }
  }, [me])

  useEffect(() => {
    load().catch(() => {})
  }, [load])

  async function setDormStatus(id: number, status: string) {
    await api(`/dorms/${id}/status/`, { method: 'PATCH', json: { status } })
    load()
  }

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (loading || !me) {
    return (
      <PageShell title="แดชบอร์ด">
        <div className="grid place-items-center py-20 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      </PageShell>
    )
  }

  const total = stats?.tickets.total ?? 0
  const donePct = total ? Math.round(((stats?.tickets.done ?? 0) / total) * 100) : 0
  const titleByRole = {
    admin: 'แดชบอร์ดแอดมินระบบกลาง',
    owner: `แดชบอร์ดเจ้าของหอ${me.dormitory ? ' · ' + me.dormitory.name : ''}`,
    tenant: `สวัสดี ${me.username}${me.dormitory ? ' · ' + me.dormitory.name : ''}`,
  }[me.role]

  const needsJoin = me.role === 'tenant' && !me.dormitory
  const ownerPending = me.role === 'owner' && me.dormitory && me.dormitory.status !== 'approved'

  return (
    <PageShell
      title={titleByRole}
      subtitle={me.role === 'tenant' && me.room_number ? `ห้อง ${me.room_number}` : undefined}
      action={
        me.role === 'tenant' && me.dormitory ? (
          <Link href="/tickets/new" className={primaryBtnCls}>
            + แจ้งซ่อมใหม่
          </Link>
        ) : undefined
      }
    >
      {needsJoin && <JoinDormForm onJoined={refresh} />}

      {ownerPending && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-500">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div className="text-sm">
            <p className="font-bold">หอพักของคุณอยู่ในสถานะ "{me.dormitory?.status_label}"</p>
            <p className="mt-0.5 opacity-90">
              ต้องรอแอดมินระบบกลางอนุมัติก่อน ลูกหอจึงจะใช้รหัสเข้าหอและแจ้งซ่อมได้
            </p>
          </div>
        </div>
      )}

      {/* รหัสเข้าหอ (เฉพาะเจ้าของหอที่อนุมัติแล้ว) */}
      {me.role === 'owner' && dormInfo?.join_code && !ownerPending && (
        <div className={`${cardCls} flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <p className="text-xs font-semibold text-muted-foreground">รหัสเข้าหอของคุณ (ส่งให้ลูกหอกรอกตอนสมัคร/เข้าร่วม)</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-primary">{dormInfo.join_code}</p>
          </div>
          <button type="button" onClick={() => copyCode(dormInfo.join_code!)} className={outlineBtnCls}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}
          </button>
        </div>
      )}

      {/* ตัวเลขสถิติ */}
      {stats && !needsJoin && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={cardCls}>
              <p className="text-xs font-semibold text-muted-foreground">ใบแจ้งซ่อมทั้งหมด</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{stats.tickets.total}</p>
              <p className="mt-1 text-xs text-muted-foreground">เร่งด่วนที่ยังไม่เสร็จ {stats.tickets.urgent} รายการ</p>
            </div>
            {(['pending', 'in_progress', 'done'] as const).map((key) => (
              <div key={key} className={cardCls}>
                <p className="text-xs font-semibold text-muted-foreground">
                  {STATUS_META[key].emoji} {STATUS_META[key].label}
                </p>
                <p className="mt-1 text-3xl font-bold text-foreground">{stats.tickets[key]}</p>
                <Link href={`/tickets?status=${key}`} className="mt-1 inline-block text-xs text-primary hover:underline">
                  ดูรายการ →
                </Link>
              </div>
            ))}
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-foreground">อัตราการซ่อมเสร็จ</span>
              <span className="font-bold text-emerald-500">{donePct}%</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${donePct}%` }} />
            </div>
            {stats.by_category.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {stats.by_category.map((c) => (
                  <span key={c.category} className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                    {c.label} · {c.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ภาพรวมของแอดมิน */}
      {me.role === 'admin' && stats?.dorms && stats.users && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={cardCls}>
              <Building2 className="size-5 text-primary" />
              <p className="mt-2 text-3xl font-bold text-foreground">{stats.dorms.total}</p>
              <p className="text-xs text-muted-foreground">หอพักทั้งหมด</p>
            </div>
            <div className={cardCls}>
              <Clock className="size-5 text-amber-500" />
              <p className="mt-2 text-3xl font-bold text-foreground">{stats.dorms.pending}</p>
              <p className="text-xs text-muted-foreground">หอพักรออนุมัติ</p>
            </div>
            <div className={cardCls}>
              <Wrench className="size-5 text-primary" />
              <p className="mt-2 text-3xl font-bold text-foreground">{stats.users.owners}</p>
              <p className="text-xs text-muted-foreground">เจ้าของหอ</p>
            </div>
            <div className={cardCls}>
              <Users className="size-5 text-primary" />
              <p className="mt-2 text-3xl font-bold text-foreground">{stats.users.tenants}</p>
              <p className="text-xs text-muted-foreground">ลูกหอ / ผู้เช่า</p>
            </div>
          </div>

          <div className={cardCls}>
            <h2 className="mb-4 font-bold text-foreground">จัดการหอพักทั้งหมดในระบบ</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3">หอพัก</th>
                    <th className="py-2 pr-3">เจ้าของ</th>
                    <th className="py-2 pr-3">ลูกหอ</th>
                    <th className="py-2 pr-3">ใบแจ้งซ่อม</th>
                    <th className="py-2 pr-3">สถานะ</th>
                    <th className="py-2">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {dorms.map((d) => (
                    <tr key={d.id} className="border-b border-border/60 last:border-0">
                      <td className="py-3 pr-3 font-semibold text-foreground">
                        {d.name}
                        <div className="font-mono text-[11px] font-normal text-muted-foreground">{d.join_code}</div>
                      </td>
                      <td className="py-3 pr-3 text-muted-foreground">
                        {d.owner}
                        <div className="text-[11px]">{d.owner_email}</div>
                      </td>
                      <td className="py-3 pr-3">{d.tenant_count}</td>
                      <td className="py-3 pr-3">{d.ticket_count}</td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DORM_STATUS_META[d.status].badge}`}>
                          {DORM_STATUS_META[d.status].label}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          {d.status !== 'approved' && (
                            <button onClick={() => setDormStatus(d.id, 'approved')} className="rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-500 hover:bg-emerald-500/25">
                              อนุมัติ
                            </button>
                          )}
                          {d.status !== 'suspended' && (
                            <button onClick={() => setDormStatus(d.id, 'suspended')} className="rounded-lg bg-red-500/15 px-3 py-1 text-xs font-bold text-red-500 hover:bg-red-500/25">
                              ระงับ
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ใบแจ้งซ่อมล่าสุด */}
      {!needsJoin && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-foreground">ใบแจ้งซ่อมล่าสุด</h2>
            <Link href="/tickets" className="text-sm text-primary hover:underline">
              ดูทั้งหมด →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              ยังไม่มีใบแจ้งซ่อม
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((t) => (
                <TicketCard key={t.id} ticket={t} showDorm={me.role === 'admin'} />
              ))}
            </div>
          )}
        </section>
      )}
    </PageShell>
  )
}
