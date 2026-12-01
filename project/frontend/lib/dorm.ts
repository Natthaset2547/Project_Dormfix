// ค่าคงที่และฟังก์ชันช่วยที่ใช้ร่วมกันหลายหน้า

export const APP_NAME = 'DormFix'

export type TicketStatus = 'pending' | 'in_progress' | 'done'

export const STATUS_META: Record<
  TicketStatus,
  { label: string; emoji: string; badge: string; dot: string; bar: string }
> = {
  pending: {
    label: 'รอตรวจสอบ',
    emoji: '🔴',
    badge: 'border-red-500/40 bg-red-500/10 text-red-500',
    dot: 'bg-red-500',
    bar: 'bg-red-500',
  },
  in_progress: {
    label: 'กำลังดำเนินการซ่อม',
    emoji: '🟡',
    badge: 'border-amber-500/40 bg-amber-500/10 text-amber-500',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
  },
  done: {
    label: 'ซ่อมเสร็จเรียบร้อย',
    emoji: '🟢',
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
  },
}

export const STATUS_ORDER: TicketStatus[] = ['pending', 'in_progress', 'done']

export const CATEGORIES = [
  { value: 'electric', label: 'ไฟฟ้า', icon: '💡' },
  { value: 'plumbing', label: 'ประปา / ท่อน้ำ', icon: '🚿' },
  { value: 'aircon', label: 'แอร์ / พัดลม', icon: '❄️' },
  { value: 'furniture', label: 'เฟอร์นิเจอร์', icon: '🛏️' },
  { value: 'internet', label: 'อินเทอร์เน็ต / Wi-Fi', icon: '📶' },
  { value: 'door', label: 'ประตู / กุญแจ', icon: '🔑' },
  { value: 'other', label: 'อื่นๆ', icon: '🔧' },
]

export const ROLE_LABEL: Record<string, string> = {
  admin: 'แอดมินระบบกลาง',
  owner: 'เจ้าของหอพัก',
  tenant: 'ลูกหอ / ผู้เช่า',
}

export const DORM_STATUS_META: Record<string, { label: string; badge: string }> = {
  pending: { label: 'รออนุมัติ', badge: 'border-amber-500/40 bg-amber-500/10 text-amber-500' },
  approved: { label: 'อนุมัติแล้ว', badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500' },
  suspended: { label: 'ระงับการใช้งาน', badge: 'border-red-500/40 bg-red-500/10 text-red-500' },
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// class ของช่องกรอกข้อมูลและการ์ด (ใช้ซ้ำทุกหน้าเพื่อให้หน้าตาเหมือนกัน)
export const inputCls =
  'h-11 w-full rounded-xl border border-border bg-muted/60 px-4 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-2 focus:ring-ring/25'
export const textareaCls =
  'w-full rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-2 focus:ring-ring/25'
export const cardCls = 'rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6'
export const primaryBtnCls =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-50'
export const outlineBtnCls =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'
