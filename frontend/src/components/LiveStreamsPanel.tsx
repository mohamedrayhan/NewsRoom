import { Article } from '../types'
import { NewsImage } from './NewsImage'

interface LiveStreamsPanelProps {
  streams: {
    tamil_nadu: Article[]
    india: Article[]
    world: Article[]
    biz_tech: Article[]
  }
  paused: boolean
}

interface StreamRowProps {
  label: string
  accent: string
  items: Article[]
  direction: 'left' | 'right'
  durationSec: number
  paused: boolean
}

function StreamRow({ label, accent, items, direction, durationSec, paused }: StreamRowProps) {
  const repeated = items.length > 0 ? [...items, ...items] : []

  return (
    <div className="marquee-container flex flex-1 flex-col border-b border-broadcast-divider last:border-b-0">
      <div className="flex items-center justify-between bg-broadcast-panel/85 px-3 py-1">
        <span className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${accent}`}>
          {label}
        </span>
        <span className="tabular-nums text-[10px] font-medium text-broadcast-muted">
          {items.length} LIVE
        </span>
      </div>

      <div className="relative flex flex-1 items-center overflow-hidden py-2">
        {repeated.length > 0 ? (
          <div
            className={`${direction === 'left' ? 'animate-marquee-left' : 'animate-marquee-right'} ${
              paused ? 'marquee-paused' : ''
            }`}
            style={{ '--marquee-duration': `${durationSec}s` } as React.CSSProperties}
          >
            {repeated.map((item, idx) => (
              <a
                key={`${item.id}-${idx}`}
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group mr-3 inline-flex w-[270px] shrink-0 items-center gap-2.5 overflow-hidden rounded border border-broadcast-divider/70 bg-broadcast-panel/60 p-1.5 transition hover:border-broadcast-blue/60"
              >
                {/* 16:9 Article-Matched Thumbnail */}
                <div className="aspect-video w-[74px] shrink-0 overflow-hidden rounded-sm bg-broadcast-bg">
                  <NewsImage article={item} compact />
                </div>

                {/* Headline & Publisher */}
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="line-clamp-2 text-[11px] font-semibold text-broadcast-text transition group-hover:text-broadcast-blue">
                    {item.title}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-wider text-broadcast-muted">
                    <span className="truncate">{item.source}</span>
                    {item.is_breaking && (
                      <span className="shrink-0 rounded bg-broadcast-red px-1 text-[8px] font-bold text-white">
                        LIVE
                      </span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="px-3 text-xs text-broadcast-muted">Awaiting live updates...</div>
        )}
      </div>
    </div>
  )
}

export function LiveStreamsPanel({ streams, paused }: LiveStreamsPanelProps) {
  return (
    <aside className="flex w-full flex-col bg-broadcast-secondary/60 lg:w-[440px] xl:w-[500px]">
      <StreamRow
        label="Tamil Nadu Live"
        accent="text-broadcast-blue"
        items={streams.tamil_nadu}
        direction="left"
        durationSec={60}
        paused={paused}
      />
      <StreamRow
        label="India Live"
        accent="text-broadcast-green"
        items={streams.india}
        direction="right"
        durationSec={65}
        paused={paused}
      />
      <StreamRow
        label="World Live"
        accent="text-amber-400"
        items={streams.world}
        direction="left"
        durationSec={70}
        paused={paused}
      />
      <StreamRow
        label="Business & Technology"
        accent="text-purple-400"
        items={streams.biz_tech}
        direction="right"
        durationSec={55}
        paused={paused}
      />
    </aside>
  )
}
