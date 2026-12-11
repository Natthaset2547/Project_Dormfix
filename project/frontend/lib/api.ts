// ไฟล์เชื่อมต่อหน้าบ้าน (Next.js) กับหลังบ้าน (Django REST API)
// ทุกหน้าเรียก API ผ่านฟังก์ชัน api() ตัวเดียวนี้ — ใส่ session cookie + CSRF token ให้อัตโนมัติ

const localBackendHost =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'localhost'
    : '127.0.0.1'

export const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://dormfix-backend-egcu.onrender.com'
    : `http://${localBackendHost}:8000`)

export type Role = 'admin' | 'owner' | 'tenant'

export type Me = {
  id: number
  username: string
  email: string
  is_staff: boolean
  role: Role
  can_delete_account?: boolean
  avatar: string | null
  phone: string
  room_number: string
  dormitory: { id: number; name: string; status: string; status_label: string } | null
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function getCsrfToken(): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/api/auth/csrf/`, { credentials: 'include' })
  const data = await res.json()
  return data.csrfToken
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  json?: unknown // ส่งเป็น JSON
  form?: FormData // ส่งเป็นฟอร์ม (ใช้เวลาแนบรูป)
}

export async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = {}
  let body: BodyInit | undefined

  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.json)
  }
  if (opts.form) body = opts.form
  if (method !== 'GET') headers['X-CSRFToken'] = await getCsrfToken()

  const res = await fetch(`${BACKEND_URL}/api${path}`, {
    method,
    headers,
    body,
    credentials: 'include',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง', res.status)
  return data as T
}
