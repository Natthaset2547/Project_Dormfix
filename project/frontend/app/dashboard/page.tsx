'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Building2, Check, Clock, Copy, Loader2, Search, ShieldCheck, Trash2, UserPlus, Users, Wrench, AlertTriangle } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { JoinDormForm } from '@/components/join-dorm-form'
import { TicketCard, type TicketSummary } from '@/components/ticket-card'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { DORM_STATUS_META, ROLE_LABEL, STATUS_META, cardCls, inputCls, outlineBtnCls, primaryBtnCls } from '@/lib/dorm'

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

type AdminRow = {
  id: number
  username: string
  email: string
  is_me: boolean
  date_joined: string
}

type ManagedUserRow = {
  id: number
  username: string
  email: string
  role: 'owner' | 'tenant'
  dorm_name: string
  room_number: string
  phone: string
  is_active: boolean
  date_joined: string
}

export default function DashboardPage() {
  const router = useRouter()
  const { me, loading, refresh } = useMe()
  const [stats, setStats] = useState<Stats | null>(null)
  const [recent, setRecent] = useState<TicketSummary[]>([])
  const [dorms, setDorms] = useState<DormRow[]>([])
  const [admins, setAdmins] = useState<AdminRow[]>([])
  const [usersList, setUsersList] = useState<ManagedUserRow[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'owner' | 'tenant'>('all')
  const [maxAdmins, setMaxAdmins] = useState(3)
  const [newAdmin, setNewAdmin] = useState({ username: '', email: '', password: '' })
  const [adminError, setAdminError] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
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
    if (me.role === 'admin') {
      const [dList, aRes, uList] = await Promise.all([
        api<DormRow[]>('/dorms/'),
        api<{ max_admins: number; admins: AdminRow[] }>('/admins/'),
        api<ManagedUserRow[]>('/users/'),
      ])
      setDorms(dList)
      setAdmins(aRes.admins)
      setMaxAdmins(aRes.max_admins)
      setUsersList(uList)
    }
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

  async function toggleUserActive(u: ManagedUserRow) {
    const actionLabel = u.is_active ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'
    if (!confirm(`ต้องการ${actionLabel} "${u.username}" ใช่ไหม?`)) return
    const updated = await api<ManagedUserRow>(`/users/${u.id}/active/`, {
      method: 'PATCH',
      json: { is_active: !u.is_active },
    })
    setUsersList((prev) => prev.map((item) => (item.id === u.id ? updated : item)))
  }

  async function handleDeleteUser(u: ManagedUserRow) {
    const msg =
      u.role === 'owner'
        ? `ยืนยันลบบัญชีเจ้าของหอ "${u.username}" ถาวร?\nหอพัก ประกาศ และใบแจ้งซ่อมของหอนี้จะถูกลบไปด้วย (บัญชีลูกหอจะไม่ถูกลบ)`
        : `ยืนยันลบบัญชีลูกหอ "${u.username}" ถาวร? ข้อมูลและใบแจ้งซ่อมของบัญชีนี้จะถูกลบออกทั้งหมด`
    if (!confirm(msg)) return
    await api(`/users/${u.id}/`, { method: 'DELETE' })
    load()
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault()
    setAdminError('')
    setAddingAdmin(true)
    try {
      const res = await api<{ max_admins: number; admins: AdminRow[] }>('/admins/', {
        method: 'POST',
        json: newAdmin,
      })
      setAdmins(res.admins)
      setMaxAdmins(res.max_admins)
      setNewAdmin({ username: '', email: '', password: '' })
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'เพิ่มแอดมินไม่สำเร็จ')
    } finally {
      setAddingAdmin(false)
    }
  }

  async function handleRemoveAdmin(id: number, username: string) {
    if (!confirm(`ลบบัญชีแอดมิน "${username}" ออกจากระบบใช่ไหม?`)) return
    setAdminError('')
    try {
      const res = await api<{ max_admins: number; admins: AdminRow[] }>(`/admins/${id}/`, {
        method: 'DELETE',
      })
      setAdmins(res.admins)
      setMaxAdmins(res.max_admins)
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'ลบแอดมินไม่สำเร็จ')
    }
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

          {me.role !== 'tenant' && (
            <div className={cardCls}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-foreground">ภาพรวมงานซ่อม</span>
                <span className="font-semibold text-emerald-500">
                  ซ่อมเสร็จแล้ว {stats.tickets.done} จาก {stats.tickets.total} งาน
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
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
          )}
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

          {/* รายชื่อผู้ใช้งานทั้งหมด (เจ้าของหอ & ลูกหอ) */}
          <div className={`${cardCls} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="size-5 text-primary" />
                <div>
                  <h2 className="font-bold text-foreground">รายชื่อผู้ใช้งานทั้งหมด (เจ้าของหอ & ลูกหอ)</h2>
                  <p className="text-xs text-muted-foreground">
                    ตรวจสอบข้อมูลสมาชิกและระงับบัญชีชั่วคราวได้ (ใช้คอลัมน์ is_active ในฐานข้อมูล)
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'owner', 'tenant'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setUserRoleFilter(r)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      userRoleFilter === r
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {r === 'all' ? `ทั้งหมด (${usersList.length})` : r === 'owner' ? 'เจ้าของหอ' : 'ลูกหอ'}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ค้นหาชื่อผู้ใช้ อีเมล หรือชื่อหอพัก..."
                className={`${inputCls} pl-10`}
              />
            </div>

            {(() => {
              const q = userSearch.trim().toLowerCase()
              const filteredUsers = usersList.filter((u) => {
                if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false
                if (!q) return true
                return (
                  u.username.toLowerCase().includes(q) ||
                  u.email.toLowerCase().includes(q) ||
                  u.dorm_name.toLowerCase().includes(q)
                )
              })
              if (filteredUsers.length === 0) {
                return (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    ไม่พบรายชื่อผู้ใช้งานตามเงื่อนไขที่ค้นหา
                  </p>
                )
              }
              return (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] text-left text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="py-2 pr-3">ผู้ใช้งาน</th>
                        <th className="py-2 pr-3">บทบาท</th>
                        <th className="py-2 pr-3">หอพัก / ห้อง</th>
                        <th className="py-2 pr-3">สถานะ</th>
                        <th className="py-2">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="border-b border-border/60 last:border-0">
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-foreground">{u.username}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {u.email}{u.phone ? ` · ${u.phone}` : ''}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                              {ROLE_LABEL[u.role]}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-muted-foreground">
                            {u.dorm_name ? (
                              <>
                                <span className="text-foreground">{u.dorm_name}</span>
                                {u.room_number && <span className="text-xs"> · ห้อง {u.room_number}</span>}
                              </>
                            ) : (
                              <span className="text-xs">ยังไม่สังกัดหอ</span>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                u.is_active
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                                  : 'border-red-500/40 bg-red-500/10 text-red-500'
                              }`}
                            >
                              {u.is_active ? 'ใช้งานปกติ' : 'ถูกระงับ'}
                            </span>
                          </td>
                          <td className="py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleUserActive(u)}
                                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                                  u.is_active
                                    ? 'bg-amber-500/15 text-amber-500 hover:bg-amber-500/25'
                                    : 'bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25'
                                }`}
                              >
                                {u.is_active ? 'ระงับบัญชี' : 'ปลดระงับ'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-500 transition hover:bg-red-500/25"
                                title="ลบบัญชีถาวร"
                              >
                                <Trash2 className="size-3.5" /> ลบ
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })()}
          </div>

          {/* จัดการบัญชีแอดมินระบบกลาง (จำกัดโควตาสูงสุด) */}
          <div className={`${cardCls} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-5 text-primary" />
                <div>
                  <h2 className="font-bold text-foreground">จัดการบัญชีแอดมินระบบกลาง</h2>
                  <p className="text-xs text-muted-foreground">
                    กำหนดจำนวนแอดมินสูงสุดได้ไม่เกิน {maxAdmins} คน (แอดมินลบตัวเองได้เมื่อมีมากกว่า 1 คน)
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                {admins.length} / {maxAdmins} คน
              </span>
            </div>

            <div className="divide-y divide-border rounded-xl border border-border">
              {admins.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-foreground">
                      {a.username}{' '}
                      {a.is_me && (
                        <span className="ml-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                          บัญชีของคุณ
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{a.email}</p>
                  </div>
                  {a.is_me ? (
                    <Link href="/profile" className="text-xs text-muted-foreground hover:text-primary hover:underline">
                      จัดการที่หน้าโปรไฟล์
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemoveAdmin(a.id, a.username)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 transition hover:bg-red-500/10"
                    >
                      <Trash2 className="size-3.5" /> ลบแอดมิน
                    </button>
                  )}
                </div>
              ))}
            </div>

            {admins.length < maxAdmins ? (
              <form onSubmit={handleAddAdmin} className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserPlus className="size-4 text-primary" /> เพิ่มแอดมินคนใหม่ (เหลือโควตา {maxAdmins - admins.length} คน)
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={newAdmin.username}
                    onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
                    placeholder="ชื่อผู้ใช้"
                    className={inputCls}
                  />
                  <input
                    required
                    type="email"
                    value={newAdmin.email}
                    onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                    placeholder="อีเมล"
                    className={inputCls}
                  />
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={newAdmin.password}
                    onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                    placeholder="รหัสผ่าน (8+ ตัวอักษร)"
                    className={inputCls}
                  />
                </div>
                {adminError && <p className="text-sm text-red-500">{adminError}</p>}
                <button type="submit" disabled={addingAdmin} className={primaryBtnCls}>
                  {addingAdmin ? 'กำลังสร้าง...' : '+ เพิ่มแอดมิน'}
                </button>
              </form>
            ) : (
              <p className="rounded-xl bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
                ครบจำนวนแอดมินสูงสุดที่กำหนดไว้แล้ว ({maxAdmins} คน) — หากต้องการเพิ่มคนใหม่ต้องลบแอดมินเดิมออกก่อน
              </p>
            )}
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
