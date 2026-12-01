import { STATUS_META, type TicketStatus } from '@/lib/dorm'

// ป้ายสถานะ 3 สี 🔴 รอตรวจสอบ / 🟡 กำลังซ่อม / 🟢 ซ่อมเสร็จ
export function StatusBadge({ status }: { status: TicketStatus }) {
  const meta = STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}
