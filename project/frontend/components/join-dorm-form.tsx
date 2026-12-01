'use client'

import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { api } from '@/lib/api'
import { cardCls, inputCls, primaryBtnCls } from '@/lib/dorm'

// ฟอร์มให้ลูกหอกรอก "รหัสเข้าหอ" เพื่อเข้าร่วมหอพัก
export function JoinDormForm({ onJoined }: { onJoined: () => void }) {
  const [code, setCode] = useState('')
  const [room, setRoom] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/dorm/join/', { method: 'POST', json: { join_code: code, room_number: room } })
      onJoined()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าร่วมหอไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className={`${cardCls} space-y-3`}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </span>
        <div>
          <h2 className="font-bold text-foreground">เข้าร่วมหอพักของคุณ</h2>
          <p className="text-xs text-muted-foreground">ขอรหัสเข้าหอ (เช่น DF-7K2QX9) จากเจ้าของหอ แล้วกรอกที่นี่</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="รหัสเข้าหอ" className={inputCls} />
        <input required value={room} onChange={(e) => setRoom(e.target.value)} placeholder="เลขห้อง เช่น A101" className={inputCls} />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button type="submit" disabled={loading} className={primaryBtnCls}>
        {loading ? 'กำลังตรวจสอบ...' : 'เข้าร่วมหอพัก'}
      </button>
    </form>
  )
}
