'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, MapPin, Phone, User } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { JoinDormForm } from '@/components/join-dorm-form'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { DORM_STATUS_META, cardCls, outlineBtnCls } from '@/lib/dorm'

type DormInfo = {
  id: number
  name: string
  address: string
  phone: string
  description: string
  status: string
  owner: string
  tenant_count: number
  ticket_count: number
  join_code?: string
}
type Member = { id: number; username: string; email: string; room_number: string; phone: string; ticket_count: number }

export default function MyDormPage() {
  const router = useRouter()
  const { me, loading, refresh } = useMe()
  const [dorm, setDorm] = useState<DormInfo | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!loading && !me) router.push('/login')
    if (me?.role === 'admin') router.push('/dashboard')
  }, [loading, me, router])

  const load = useCallback(async () => {
    const d = await api<{ dormitory: DormInfo | null; members: Member[] }>('/dorm/me/')
    setDorm(d.dormitory)
    setMembers(d.members)
  }, [])

  useEffect(() => {
    if (me && me.role !== 'admin') load().catch(() => {})
  }, [me, load])

  async function removeMember(id: number, name: string) {
    if (!confirm(`นำ ${name} ออกจากหอพักใช่ไหม?`)) return
    await api(`/dorm/members/${id}/remove/`, { method: 'POST' })
    load()
  }

  async function leave() {
    if (!confirm('ออกจากหอพักนี้ใช่ไหม?')) return
    await api('/dorm/leave/', { method: 'POST' })
    await refresh()
    load()
  }

  return (
    <PageShell title="หอพักของฉัน" narrow>
      {!dorm ? (
        me?.role === 'tenant' ? (
          <JoinDormForm onJoined={() => { refresh(); load() }} />
        ) : (
          <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูลหอพัก</p>
        )
      ) : (
        <>
          <div className={`${cardCls} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-foreground">{dorm.name}</h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DORM_STATUS_META[dorm.status].badge}`}>
                {DORM_STATUS_META[dorm.status].label}
              </span>
            </div>
            {dorm.description && <p className="text-sm text-muted-foreground">{dorm.description}</p>}
            <div className="space-y-1.5 text-sm text-muted-foreground">
              {dorm.address && <p className="flex items-center gap-2"><MapPin className="size-4" /> {dorm.address}</p>}
              {dorm.phone && <p className="flex items-center gap-2"><Phone className="size-4" /> {dorm.phone}</p>}
              <p className="flex items-center gap-2"><User className="size-4" /> เจ้าของหอ: {dorm.owner}</p>
              {me?.role === 'tenant' && <p>ห้องของคุณ: <b className="text-foreground">{me.room_number || '-'}</b></p>}
            </div>
            <div className="flex gap-6 border-t border-border pt-3 text-sm">
              <span>ลูกหอ <b className="text-foreground">{dorm.tenant_count}</b> คน</span>
              <span>ใบแจ้งซ่อม <b className="text-foreground">{dorm.ticket_count}</b> ใบ</span>
            </div>
            {me?.role === 'tenant' && (
              <button onClick={leave} className={outlineBtnCls}>ออกจากหอพักนี้</button>
            )}
          </div>

          {me?.role === 'owner' && dorm.join_code && (
            <div className={`${cardCls} flex flex-wrap items-center justify-between gap-4`}>
              <div>
                <p className="text-xs font-semibold text-muted-foreground">รหัสเข้าหอ (ส่งให้ลูกหอ)</p>
                <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-primary">{dorm.join_code}</p>
              </div>
              <button
                onClick={() => { navigator.clipboard?.writeText(dorm.join_code!); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
                className={outlineBtnCls}
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}
              </button>
            </div>
          )}

          {me?.role === 'owner' && (
            <div className={cardCls}>
              <h2 className="mb-3 font-bold text-foreground">รายชื่อลูกหอ ({members.length})</h2>
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground">ยังไม่มีลูกหอเข้าร่วม ส่งรหัสเข้าหอให้ลูกหอได้เลย</p>
              ) : (
                <div className="divide-y divide-border">
                  {members.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-foreground">
                          {m.username} <span className="font-normal text-muted-foreground">· ห้อง {m.room_number || '-'}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">{m.email}{m.phone ? ` · ${m.phone}` : ''} · แจ้งซ่อม {m.ticket_count} ใบ</p>
                      </div>
                      <button onClick={() => removeMember(m.id, m.username)} className="rounded-lg px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-500/10">
                        นำออก
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}
