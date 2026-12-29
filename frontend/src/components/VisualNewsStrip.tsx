import { Article } from '../types'
import { NewsImage } from './NewsImage'

interface VisualNewsStripProps {
  items: Article[]
  paused: boolean
  onSelectArticle?: (article: Article) => void
}

export function VisualNewsStrip({ items, paused, onSelectArticle }: VisualNewsStripProps) {
  if (!items.length) return null
  const repeated = [...items, ...items]

  return (
    <section className="marquee-container flex items-center overflow-hidden border-t border-broadcast-divider bg-broadcast-secondary/80 py-2">
      <div className="hidden shrink-0 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-broadcast-muted sm:block">
        Visual Wall
      </div>

      <div className="min-w-0 flex-1 overflow-hidden">
        <div
          className={`animate-marquee-left ${paused ? 'marquee-paused' : ''}`}
          style={{ '--marquee-duration': `${Math.max(45, items.length * 5)}s` } as React.CSSProperties}
        >
          {repeated.map((item, idx) => (
            <a
              key={`${item.id}-${idx}`}
              href={item.source_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (onSelectArticle) {
                  e.preventDefault()
                  onSelectArticle(item)
                }
              }}
              className="group relative mr-2.5 block aspect-video w-[148px] shrink-0 overflow-hidden rounded border border-broadcast-divider/70 bg-broadcast-panel transition hover:border-broadcast-blue"
              title={`${item.title} — ${item.source}`}
            >
              <NewsImage article={item} compact />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent opacity-80 transition group-hover:opacity-100" />
              <div className="absolute bottom-1 left-1.5 right-1.5">
                <div className="truncate text-[9px] font-bold uppercase tracking-wider text-broadcast-blue">
                  {item.category}
                </div>
                <div className="truncate text-[10px] font-semibold text-white">
                  {item.title}
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
