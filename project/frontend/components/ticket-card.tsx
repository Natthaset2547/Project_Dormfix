import Link from 'next/link'
import { MessageSquare, MapPin, Building2, Clock } from 'lucide-react'
import { StatusBadge } from '@/components/status-badge'
import { CATEGORIES, formatDate, type TicketStatus } from '@/lib/dorm'

export type TicketSummary = {
  id: number
  code: string
  title: string
  category: string
  category_label: string
  status: TicketStatus
  priority: 'normal' | 'urgent'
  room_number: string
  dormitory: { id: number; name: string }
  reporter: string
  created_at: string
  comment_count: number
  cover: string | null
}

export function TicketCard({ ticket, showDorm = false }: { ticket: TicketSummary; showDorm?: boolean }) {
  const icon = CATEGORIES.find((c) => c.value === ticket.category)?.icon ?? '🔧'
  return (
    <Link
      href={`/tickets/${ticket.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      {ticket.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ticket.cover} alt={ticket.title} className="h-36 w-full object-cover" />
      ) : (
        <div className="grid h-24 place-items-center bg-muted/50 text-4xl">{icon}</div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={ticket.status} />
          {ticket.priority === 'urgent' && ticket.status !== 'done' && (
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
              เร่งด่วน
            </span>
          )}
          <span className="ml-auto font-mono text-xs text-muted-foreground">#{ticket.code}</span>
        </div>
        <h3 className="line-clamp-2 text-base font-bold text-foreground group-hover:text-primary">
          {ticket.title}
        </h3>
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" /> ห้อง {ticket.room_number}
          </span>
          <span>{ticket.category_label}</span>
          {showDorm && (
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5" /> {ticket.dormitory.name}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" /> {formatDate(ticket.created_at)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="size-3.5" /> {ticket.comment_count}
          </span>
        </div>
      </div>
    </Link>
  )
}
