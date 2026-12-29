import { useEffect } from 'react'
import { Clock, ExternalLink, Layers, Radio } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Article } from '../types'
import { NewsImage } from './NewsImage'

interface MainHeadlineStageProps {
  articles: Article[]
  activeIndex: number
  onSelectIndex: (idx: number) => void
  connection: string
}

function formatISTTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function regionLabel(region: string): string {
  if (region === 'tamil_nadu') return 'TAMIL NADU'
  if (region === 'india') return 'INDIA'
  return 'WORLD'
}

export function MainHeadlineStage({
  articles,
  activeIndex,
  onSelectIndex,
  connection,
}: MainHeadlineStageProps) {
  const safeIndex = articles.length > 0 ? activeIndex % articles.length : 0
  const current = articles[safeIndex]
  const nextArticle = articles.length > 1 ? articles[(safeIndex + 1) % articles.length] : null

  // Preload next main story's image for flash-free transitions
  useEffect(() => {
    if (nextArticle?.image_url) {
      const img = new Image()
      img.src = nextArticle.image_url
    }
  }, [nextArticle?.image_url])

  if (!current) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center border-b border-broadcast-divider p-8 text-center lg:border-b-0 lg:border-r">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-broadcast-blue/40 bg-broadcast-blue/10 text-broadcast-blue">
          <Radio className="h-6 w-6 animate-pulse" />
        </div>
        <h2 className="font-display text-2xl font-bold tracking-wide text-broadcast-text sm:text-3xl">
          {connection === 'offline' ? 'FEED CONNECTION OFFLINE' : 'INITIALIZING LIVE BROADCAST FEED'}
        </h2>
        <p className="mt-2 max-w-md text-sm text-broadcast-muted">
          No synthetic headlines are displayed. Start the FastAPI backend to stream live Tamil Nadu, India, and international reporting from verified RSS and API providers.
        </p>
      </section>
    )
  }

  return (
    <section className="relative flex min-h-[340px] flex-1 flex-col justify-between overflow-hidden border-b border-broadcast-divider lg:border-b-0 lg:border-r">
      {/* Split-screen broadcast stage */}
      <div className="grid flex-1 grid-cols-1 md:grid-cols-12">
        {/* LEFT: Cinematic News Photograph (approx 45% width on desktop) */}
        <div className="relative min-h-[220px] overflow-hidden bg-broadcast-secondary md:col-span-5 md:min-h-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0"
            >
              <NewsImage article={current} priority />
            </motion.div>
          </AnimatePresence>

          {/* Subtle dark gradient overlays for readability */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-broadcast-bg/90 via-broadcast-bg/20 to-transparent" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-broadcast-bg/75 hidden md:block" />

          {/* Overlay Badges */}
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]">
            <span className="rounded bg-broadcast-blue px-2 py-0.5 text-white shadow">
              {regionLabel(current.region)}
            </span>
            {current.is_breaking && (
              <span className="animate-pulse rounded bg-broadcast-red px-2 py-0.5 text-white shadow">
                Breaking
              </span>
            )}
            {!current.is_breaking && current.verification_status === 'developing' && (
              <span className="rounded bg-amber-500/90 px-2 py-0.5 text-black shadow">
                Developing
              </span>
            )}
          </div>

          {/* Image attribution */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-medium text-white/75">
            <span className="truncate">
              {current.image_url ? `Photo: ${current.image_source || current.source}` : 'NEWSROOM 24/7 Visual'}
            </span>
            {current.district && (
              <span className="rounded bg-black/55 px-1.5 py-0.5 uppercase tracking-wider text-broadcast-blue">
                {current.district}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT: Dominant Headline & Metadata */}
        <div className="flex flex-col justify-center p-5 sm:p-7 md:col-span-7">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em]">
            <span className="rounded border border-broadcast-divider bg-broadcast-panel px-2.5 py-0.5 text-broadcast-muted">
              {current.category}
            </span>
            {current.verification_status === 'corroborated' && (
              <span className="inline-flex items-center gap-1 rounded border border-broadcast-green/40 bg-broadcast-green/10 px-2.5 py-0.5 text-broadcast-green">
                <Layers className="h-3 w-3" />
                {current.source_count || 2}+ Sources
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <a
                href={current.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block"
              >
                <h2 className="font-display text-2xl font-bold leading-[1.15] tracking-tight text-broadcast-text transition-colors group-hover:text-broadcast-blue sm:text-3xl xl:text-4xl">
                  {current.title}
                </h2>
              </a>

              {current.description && (
                <p className="mt-3 line-clamp-3 max-w-2xl text-sm leading-relaxed text-broadcast-muted sm:text-base">
                  {current.description}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-broadcast-muted sm:text-sm">
                <span className="font-semibold text-broadcast-text">{current.source}</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-broadcast-blue" />
                  {formatISTTimestamp(current.published_at)} IST
                </span>
                <a
                  href={current.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-broadcast-blue hover:underline"
                >
                  Read original <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Story progress indicators */}
      <div className="flex items-center gap-1.5 border-t border-broadcast-divider/60 bg-broadcast-bg/70 px-4 py-2">
        {articles.slice(0, 10).map((item, idx) => (
          <button
            key={item.id}
            onClick={() => onSelectIndex(idx)}
            className={`h-1.5 flex-1 rounded-full transition-all ${
              idx === safeIndex
                ? 'bg-broadcast-red'
                : 'bg-broadcast-divider hover:bg-broadcast-muted'
            }`}
            aria-label={`Show headline ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  )
}
