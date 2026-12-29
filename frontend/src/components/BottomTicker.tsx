import { Article } from '../types'

interface BottomTickerProps {
  items: Article[]
  paused: boolean
}

function badgeClass(region: string): string {
  if (region === 'tamil_nadu') return 'bg-broadcast-blue/20 text-broadcast-blue'
  if (region === 'india') return 'bg-broadcast-green/20 text-broadcast-green'
  return 'bg-amber-500/20 text-amber-400'
}

export function BottomTicker({ items, paused }: BottomTickerProps) {
  const repeated = items.length > 0 ? [...items, ...items] : []

  return (
    <div className="marquee-container flex items-center overflow-hidden border-t border-broadcast-divider bg-broadcast-panel">
      <div className="shrink-0 bg-broadcast-blue px-3 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white sm:px-4">
        Headlines
      </div>

      <div className="min-w-0 flex-1 overflow-hidden py-2">
        {repeated.length > 0 ? (
          <div
            className={`animate-marquee-left ${paused ? 'marquee-paused' : ''}`}
            style={{ '--marquee-duration': `${Math.max(40, items.length * 4)}s` } as React.CSSProperties}
          >
            {repeated.map((item, idx) => (
              <a
                key={`${item.id}-${idx}`}
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-2.5 px-5 text-xs font-semibold text-broadcast-text transition hover:text-broadcast-blue sm:text-sm"
              >
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeClass(item.region)}`}>
                  {item.region === 'tamil_nadu' ? 'TN' : item.region === 'india' ? 'IN' : 'WORLD'}
                </span>
                <span>{item.title}</span>
                <span className="text-[11px] font-normal text-broadcast-muted">— {item.source}</span>
                <span className="ml-2 text-broadcast-divider">◆</span>
              </a>
            ))}
          </div>
        ) : (
          <div className="px-4 text-xs text-broadcast-muted">
            Waiting for backend news feed synchronization...
          </div>
        )}
      </div>
    </div>
  )
}
