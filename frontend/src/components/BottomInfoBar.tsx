import { Activity, Database, RefreshCw } from 'lucide-react'
import { BroadcastStats, ConnectionState } from '../types'

interface BottomInfoBarProps {
  time: string
  stats?: BroadcastStats
  connection: ConnectionState
  onRefresh: () => void
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return 'PENDING'
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(iso)) + ' IST'
    )
  } catch {
    return 'UNKNOWN'
  }
}

export function BottomInfoBar({ time, stats, connection, onRefresh }: BottomInfoBarProps) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-broadcast-divider bg-broadcast-bg px-4 py-1.5 text-[11px] text-broadcast-muted">
      <div className="flex items-center gap-4">
        <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-broadcast-text">
          <span className={`h-2 w-2 rounded-full ${connection === 'live' ? 'bg-broadcast-green' : 'bg-broadcast-red'}`} />
          LIVE NEWS
        </span>
        <span className="tabular-nums hidden sm:inline">
          <Activity className="mr-1 inline h-3 w-3 text-broadcast-blue" />
          SYNC: {formatSyncTime(stats?.last_sync_at)}
        </span>
        <span className="tabular-nums hidden md:inline">
          <Database className="mr-1 inline h-3 w-3 text-broadcast-green" />
          {stats?.new_last_hour ?? 0} NEW / HR ({stats?.total_articles ?? 0} STORED)
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-broadcast-muted transition hover:text-broadcast-text"
          title="Refresh snapshot"
        >
          <RefreshCw className="h-3 w-3" />
          Sync
        </button>
        <span className="tabular-nums font-semibold text-broadcast-text">{time} IST</span>
      </div>
    </footer>
  )
}
