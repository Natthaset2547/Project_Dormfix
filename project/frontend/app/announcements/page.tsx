'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Megaphone, Trash2 } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { api } from '@/lib/api'
import { useMe } from '@/lib/use-me'
import { cardCls, formatDate, inputCls, primaryBtnCls, textareaCls } from '@/lib/dorm'

type Announcement = {
  id: number
  title: string
  content: string
  author: string
  dormitory: string
  created_at: string
}

export default function AnnouncementsPage() {
  const router = useRouter()
  const { me, loading } = useMe()
  const [items, setItems] = useState<Announcement[]>([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && !me) router.push('/login')
  }, [loading, me, router])

  const load = useCallback(async () => {
    setItems(await api<Announcement[]>('/announcements/'))
  }, [])

  useEffect(() => {
    if (me) load().catch(() => {})
  }, [me, load])

  async function post(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api('/announcements/', { method: 'POST', json: { title, content } })
      setTitle('')
      setContent('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โพสต์ประกาศไม่สำเร็จ')
    }
  }

  async function remove(id: number) {
    if (!confirm('ลบประกาศนี้ใช่ไหม?')) return
    await api(`/announcements/${id}/`, { method: 'DELETE' })
    load()
  }

  const canPost = me?.role === 'owner' && me.dormitory?.status === 'approved'

  return (
    <PageShell
      title="ประกาศของหอพัก"
      subtitle={me?.role === 'admin' ? 'ประกาศจากทุกหอพัก' : 'ข่าวสารจากเจ้าของหอถึงลูกหอ เห็นเฉพาะคนในหอเดียวกัน'}
      narrow
    >
      {canPost && (
        <form onSubmit={post} className={`${cardCls} space-y-3`}>
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <Megaphone className="size-5 text-primary" /> โพสต์ประกาศใหม่
          </h2>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="หัวข้อประกาศ เช่น แจ้งปิดน้ำล้างแทงก์" className={inputCls} />
          <textarea required rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder="รายละเอียดประกาศ" className={textareaCls} />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" className={primaryBtnCls}>
            โพสต์ประกาศ
          </button>
        </form>
      )}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          ยังไม่มีประกาศ
        </p>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <article key={a.id} className={cardCls}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-foreground">{a.title}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {a.dormitory} · โดย {a.author} · {formatDate(a.created_at)}
                  </p>
                </div>
                {(me?.role === 'admin' || (me?.role === 'owner' && a.author === me.username)) && (
                  <button onClick={() => remove(a.id)} className="rounded-lg p-2 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500" title="ลบประกาศ">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{a.content}</p>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  )
}
