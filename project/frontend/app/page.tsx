'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Wrench,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { DORM_STATUS_META, cardCls, inputCls, outlineBtnCls, primaryBtnCls } from '@/lib/dorm'

type PublicDorm = {
  id: number
  name: string
  address: string
  phone: string
  description: string
  total_tickets: number
  done_tickets: number
}

type PublicOverview = {
  dorm_count: number
  ticket_count: number
  done_count: number
  dorms: PublicDorm[]
}

export default function HomePage() {
  const { me, loading: authLoading } = useMe()
  const [overview, setOverview] = useState<PublicOverview | null>(null)
  const [codeInput, setCodeInput] = useState('')
  const [checking, setChecking] = useState(false)
  const [foundDorm, setFoundDorm] = useState<{ name: string; join_code: string } | null>(null)
  const [codeError, setCodeError] = useState('')

  useEffect(() => {
    api<PublicOverview>('/public/overview/')
      .then(setOverview)
      .catch(() => {})
  }, [])

  async function checkJoinCode(e: React.FormEvent) {
    e.preventDefault()
    if (!codeInput.trim()) return
    setChecking(true)
    setCodeError('')
    setFoundDorm(null)
    try {
      const res = await api<{ name: string; join_code: string }>(
        `/public/check-code/?code=${encodeURIComponent(codeInput.trim())}`,
      )
      setFoundDorm(res)
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'ไม่พบรหัสเข้าหอนี้')
    } finally {
      setChecking(false)
    }
  }

  const isDormUser = Boolean(me && me.role !== 'admin')
  const myDormDetail =
    isDormUser && me?.dormitory
      ? (overview?.dorms.find((d) => d.id === me.dormitory?.id) ?? null)
      : null

  return (
    <div className="flex min-h-screen flex-col bg-secondary/40">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:py-10">
        {/* ---------- Hero ---------- */}
        <section className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-card to-card p-7 sm:p-12">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 py-1">
              <Wrench className="size-3.5 text-primary" /> ระบบแจ้งซ่อมและประกาศออนไลน์สำหรับหอพัก
            </span>
            {isDormUser && me?.dormitory ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 py-1 text-foreground">
                <Building2 className="size-3.5 text-primary" /> {me.dormitory.name}
                {me.role === 'tenant' && me.room_number ? ` · ห้อง ${me.room_number}` : ''}
              </span>
            ) : !authLoading && overview ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 py-1">
                  <Building2 className="size-3.5 text-primary" /> เปิดใช้งานแล้ว {overview.dorm_count} หอพัก
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 py-1">
                  <CheckCircle2 className="size-3.5 text-emerald-500" /> ซ่อมสำเร็จ {overview.done_count} รายการ
                </span>
              </>
            ) : null}
          </div>

          <h1 className="mt-5 max-w-3xl font-display text-3xl font-bold leading-tight text-foreground sm:text-5xl">
            แจ้งซ่อมหอพัก <span className="text-primary">สะดวกรวดเร็ว</span> ติดตามได้ทุกขั้นตอน
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            ส่งเรื่องซ่อมพร้อมรูปถ่ายจากมือถือ ติดตามสถานะการซ่อมและเวลานัดช่างได้ตลอด 24 ชั่วโมง
            พร้อมรับข่าวประกาศจากหอพักของคุณได้ในที่เดียว
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            {me ? (
              <>
                <Link href="/dashboard" className={primaryBtnCls}>
                  ไปที่แดชบอร์ดของฉัน <ArrowRight className="size-4" />
                </Link>
                {me.role === 'tenant' && me.dormitory?.status === 'approved' && (
                  <Link href="/tickets/new" className={outlineBtnCls}>
                    <Plus className="size-4" /> แจ้งซ่อมใหม่
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link href="/login" className={primaryBtnCls}>
                  เข้าสู่ระบบ
                </Link>
                <Link href="/register" className={outlineBtnCls}>
                  สมัครสมาชิกใหม่
                </Link>
              </>
            )}
          </div>
        </section>

        {/* ---------- 2 กล่องเริ่มต้นใช้งานจริง (แสดงเฉพาะตอนยังไม่ล็อกอิน) ---------- */}
        {!authLoading && !me && (
        <section className="grid gap-5 md:grid-cols-2">
          {/* สำหรับลูกหอ: กรอกรหัสเข้าหอได้ทันที */}
          <div className={`${cardCls} flex flex-col justify-between gap-4`}>
            <div>
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/12 text-primary">
                  <KeyRound className="size-5" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-foreground">สำหรับลูกหอ</h2>
                  <p className="text-xs text-muted-foreground">มีรหัสเข้าหอจากเจ้าของหอแล้ว? กรอกเพื่อเข้าร่วมได้เลย</p>
                </div>
              </div>

              <form onSubmit={checkJoinCode} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value)
                    setCodeError('')
                    setFoundDorm(null)
                  }}
                  placeholder="กรอกรหัสเข้าหอ เช่น DF-ZAD72K"
                  className={`${inputCls} font-mono uppercase`}
                />
                <button type="submit" disabled={checking} className={`${primaryBtnCls} h-11 shrink-0`}>
                  {checking ? 'กำลังเช็ก...' : 'ตรวจสอบรหัส'}
                </button>
              </form>

              {codeError && <p className="mt-2.5 text-sm text-red-500">{codeError}</p>}
              {foundDorm && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm">
                  <div>
                    <p className="text-xs text-emerald-500">พบหอพักในระบบแล้ว</p>
                    <p className="font-bold text-foreground">{foundDorm.name}</p>
                  </div>
                  <Link
                    href={`/register?role=tenant&code=${encodeURIComponent(foundDorm.join_code)}`}
                    className={primaryBtnCls}
                  >
                    สมัครเข้าหอนี้เลย <ArrowRight className="size-4" />
                  </Link>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              ยังไม่มีรหัสเข้าหอ?{' '}
              <Link href="/register?role=tenant" className="font-semibold text-primary hover:underline">
                สมัครบัญชีลูกหอไว้ก่อนได้
              </Link>
            </p>
          </div>

          {/* สำหรับเจ้าของหอพัก */}
          <div className={`${cardCls} flex flex-col justify-between gap-4`}>
            <div>
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/12 text-primary">
                  <Building2 className="size-5" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-foreground">สำหรับเจ้าของหอพัก</h2>
                  <p className="text-xs text-muted-foreground">เปิดระบบจัดการงานซ่อมและประกาศสำหรับหอของคุณ</p>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" />
                  รับแจ้งซ่อมพร้อมรูปถ่ายและเลขห้องเป็นระบบ ไม่ตกหล่น
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" />
                  อัปเดตสถานะซ่อม แจ้งชื่อช่าง และแนบรูปหลังซ่อมเสร็จได้ทันที
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" />
                  โพสต์ประกาศแจ้งข่าวปิดน้ำ-ปิดไฟ ให้ลูกหอเฉพาะหอตัวเองเห็น
                </li>
              </ul>
            </div>

            <div>
              <Link href="/register?role=owner" className={primaryBtnCls}>
                ลงทะเบียนหอพักของคุณ <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
        )}

        {/* ---------- ส่วนหอพัก: เจ้าของหอ/ลูกหอเห็นเฉพาะหอตัวเอง, คนทั่วไป/แอดมินเห็นหอทั้งหมด ---------- */}
        {!authLoading && isDormUser ? (
          <section>
            <h2 className="font-display text-2xl font-bold text-foreground">หอพักของคุณ</h2>
            {me?.dormitory ? (
              <div className={`${cardCls} mt-4 space-y-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                      <Building2 className="size-5" />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-foreground">{me.dormitory.name}</h3>
                      {myDormDetail?.address && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3.5 shrink-0" /> {myDormDetail.address}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      DORM_STATUS_META[me.dormitory.status]?.badge ?? ''
                    }`}
                  >
                    {me.dormitory.status_label}
                  </span>
                </div>

                {myDormDetail?.description && (
                  <p className="text-sm leading-relaxed text-muted-foreground">{myDormDetail.description}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <div className="flex flex-wrap gap-2">
                    <Link href="/tickets" className={outlineBtnCls}>
                      <ClipboardList className="size-4" /> ดูใบแจ้งซ่อม
                    </Link>
                    <Link href="/announcements" className={outlineBtnCls}>
                      <Megaphone className="size-4" /> ประกาศของหอ
                    </Link>
                    <Link href="/dorm" className={outlineBtnCls}>
                      <Building2 className="size-4" /> ข้อมูลหอพัก
                    </Link>
                  </div>
                  {myDormDetail?.phone && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="size-3.5" /> {myDormDetail.phone}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className={`${cardCls} mt-4 flex flex-wrap items-center justify-between gap-4`}>
                <div>
                  <h3 className="font-bold text-foreground">คุณยังไม่ได้เข้าร่วมหอพัก</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    กรอกรหัสเข้าหอที่ได้รับจากเจ้าของหอ เพื่อเริ่มแจ้งซ่อมและรับข่าวประกาศของหอคุณ
                  </p>
                </div>
                <Link href="/dorm" className={primaryBtnCls}>
                  <KeyRound className="size-4" /> กรอกรหัสเข้าหอ
                </Link>
              </div>
            )}
          </section>
        ) : !authLoading ? (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  หอพักที่เปิดใช้งานบน DormFix
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  หอพักที่ผ่านการยืนยันและเปิดรับแจ้งซ่อมออนไลน์อยู่ในขณะนี้
                </p>
              </div>
              {overview && (
                <span className="text-xs text-muted-foreground">ทั้งหมด {overview.dorm_count} แห่ง</span>
              )}
            </div>

            {!overview ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[1, 2].map((n) => (
                  <div key={n} className={`${cardCls} h-36 animate-pulse`} />
                ))}
              </div>
            ) : overview.dorms.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                ยังไม่มีหอพักที่เปิดใช้งานในขณะนี้
              </p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {overview.dorms.map((d) => (
                    <div key={d.id} className={`${cardCls} flex flex-col justify-between gap-4`}>
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                              <Building2 className="size-5" />
                            </span>
                            <div>
                              <h3 className="text-base font-bold text-foreground">{d.name}</h3>
                              {d.address && (
                                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                                  <MapPin className="size-3.5 shrink-0" /> {d.address}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                            เปิดใช้งานแล้ว
                          </span>
                        </div>

                        {d.description && (
                          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{d.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Phone className="size-3.5" /> {d.phone || 'ติดต่อผ่านเจ้าของหอ'}
                        </span>
                        <span>
                          ซ่อมเสร็จแล้ว <b className="text-foreground">{d.done_tickets}</b> งาน
                        </span>
                      </div>
                    </div>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  )
}
