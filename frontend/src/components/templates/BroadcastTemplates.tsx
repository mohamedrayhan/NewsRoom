import { useState } from 'react'
import { AlertTriangle, Clock, ExternalLink, Globe, Minimize2 } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Article } from '../../types'
import { NewsImage } from '../NewsImage'

function fmtTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

function windowSlice(items: Article[], startIdx: number, count: number): Article[] {
  if (items.length === 0) return []
  const out: Article[] = []
  for (let i = 0; i < Math.min(count, items.length); i++) {
    out.push(items[(startIdx + i) % items.length])
  }
  return out
}

/* TEMPLATE 2 — NEWS GRID (6-panel dynamically rotating visual broadcast wall) */
export function NewsGrid({ items, activeIndex }: { items: Article[]; activeIndex: number }) {
  const tiles = windowSlice(items, activeIndex, 6)
  if (!tiles.length) {
    return (
      <main className="flex flex-1 items-center justify-center text-sm text-broadcast-muted">
        Awaiting live stories from backend...
      </main>
    )
  }

  return (
    <main className="grid flex-1 grid-cols-1 gap-px bg-broadcast-divider sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map((item, slot) => (
        <a
          key={`${slot}-${item.id}`}
          href={item.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative flex min-h-[220px] flex-col justify-end overflow-hidden bg-broadcast-bg"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0"
            >
              <NewsImage article={item} />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
          <div className="relative z-10 p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className="rounded bg-broadcast-blue px-1.5 py-0.5 text-white">
                {item.region === 'tamil_nadu' ? 'TAMIL NADU' : item.region === 'india' ? 'INDIA' : 'WORLD'}
              </span>
              <span className="text-white/75">{item.category}</span>
            </div>
            <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-white group-hover:text-broadcast-blue sm:text-lg">
              {item.title}
            </h3>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/70">
              <span>{item.source}</span>
              <span className="tabular-nums">{fmtTime(item.published_at)} IST</span>
            </div>
          </div>
        </a>
      ))}
    </main>
  )
}

/* TEMPLATE 3 — BREAKING NEWS MODE (rotates active breaking + top developing stories) */
export function BreakingNewsLayout({
  breaking,
  featured,
  activeIndex,
}: {
  breaking: Article[]
  featured: Article[]
  activeIndex: number
}) {
  const breakingIds = new Set(breaking.map((b) => b.id))
  const pool = [...breaking, ...featured.filter((f) => !breakingIds.has(f.id))]
  const lead = pool.length > 0 ? pool[activeIndex % pool.length] : null
  const isTrueBreaking = Boolean(lead && breakingIds.has(lead.id))

  if (!lead) {
    return (
      <main className="flex flex-1 items-center justify-center text-sm text-broadcast-muted">
        Awaiting live breaking or developing stories...
      </main>
    )
  }

  return (
    <main className="relative flex flex-1 flex-col justify-end overflow-hidden bg-broadcast-bg">
      <AnimatePresence mode="wait">
        <motion.div
          key={lead.id}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7 }}
          className="absolute inset-0"
        >
          <NewsImage article={lead} priority />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/25" />

      <div className="relative z-10 max-w-5xl p-6 sm:p-10">
        <div
          className={`mb-3 inline-flex items-center gap-2 rounded px-3 py-1 text-xs font-extrabold uppercase tracking-[0.2em] text-white ${
            isTrueBreaking ? 'animate-pulse bg-broadcast-red' : 'bg-amber-600'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          {isTrueBreaking ? 'BREAKING NEWS' : 'DEVELOPING STORY'}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={lead.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4 }}
          >
            <a href={lead.source_url} target="_blank" rel="noopener noreferrer" className="group block">
              <h2 className="font-display text-3xl font-extrabold leading-tight text-white drop-shadow group-hover:text-broadcast-blue sm:text-5xl">
                {lead.title}
              </h2>
            </a>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-white/85">
              <span className="font-bold">{lead.source}</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-4 w-4 text-broadcast-red" /> {fmtTime(lead.published_at)} IST
              </span>
              <a
                href={lead.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-broadcast-blue hover:underline"
              >
                Original report <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <span className="tabular-nums rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/80">
                {(activeIndex % pool.length) + 1} / {pool.length}
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative z-10 flex items-center gap-1.5 px-6 pb-3 sm:px-10">
        {pool.slice(0, 10).map((item, idx) => (
          <div
            key={item.id}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${
              idx === activeIndex % Math.min(pool.length, 10) ? 'bg-broadcast-red' : 'bg-white/25'
            }`}
          />
        ))}
      </div>
    </main>
  )
}

/* TEMPLATE 4 — INFORMATION WALL (4-column dense rotating control room) */
export function InformationWall({
  streams,
  activeIndex,
}: {
  streams: { tamil_nadu: Article[]; india: Article[]; world: Article[]; biz_tech: Article[] }
  activeIndex: number
}) {
  const cols = [
    { label: 'TAMIL NADU', color: 'text-broadcast-blue', items: streams.tamil_nadu },
    { label: 'INDIA', color: 'text-broadcast-green', items: streams.india },
    { label: 'WORLD', color: 'text-amber-400', items: streams.world },
    { label: 'BIZ & TECH', color: 'text-purple-400', items: streams.biz_tech },
  ]
  return (
    <main className="grid flex-1 grid-cols-1 divide-y divide-broadcast-divider overflow-y-auto md:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
      {cols.map((col, colIdx) => {
        const visible = windowSlice(col.items, activeIndex + colIdx, 7)
        return (
          <div key={col.label} className="flex flex-col bg-broadcast-secondary/50">
            <div className="flex items-center justify-between border-b border-broadcast-divider bg-broadcast-panel px-3 py-1.5">
              <span className={`text-[10px] font-extrabold tracking-[0.2em] ${col.color}`}>
                {col.label}
              </span>
              <span className="tabular-nums text-[10px] text-broadcast-muted">
                {col.items.length} LIVE
              </span>
            </div>
            <div className="flex flex-col divide-y divide-broadcast-divider/60">
              {visible.length > 0 ? (
                visible.map((item) => (
                  <motion.a
                    key={item.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.35 }}
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-2 p-2.5 transition hover:bg-broadcast-panel/70"
                  >
                    <div className="aspect-video w-16 shrink-0 overflow-hidden rounded-sm bg-broadcast-bg">
                      <NewsImage article={item} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[11px] font-semibold leading-snug text-broadcast-text">
                        {item.title}
                      </div>
                      <div className="mt-1 text-[9px] uppercase text-broadcast-muted">
                        {item.source} • {fmtTime(item.published_at)} IST
                      </div>
                    </div>
                  </motion.a>
                ))
              ) : (
                <div className="p-3 text-xs text-broadcast-muted">Awaiting live updates...</div>
              )}
            </div>
          </div>
        )
      })}
    </main>
  )
}

/* TEMPLATE 5 — MINIMAL CINEMA */
export function MinimalCinema({ articles, activeIndex }: { articles: Article[]; activeIndex: number }) {
  const lead = articles[activeIndex % Math.max(articles.length, 1)]
  if (!lead) return <main className="flex flex-1 items-center justify-center text-broadcast-muted">Loading...</main>

  return (
    <main className="relative flex flex-1 flex-col justify-end overflow-hidden bg-black">
      <AnimatePresence mode="wait">
        <motion.div
          key={lead.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="absolute inset-0"
        >
          <NewsImage article={lead} priority />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
      <div className="relative z-10 max-w-4xl p-6 sm:p-12">
        <span className="text-[11px] font-bold uppercase tracking-[0.26em] text-broadcast-blue">
          {lead.category} • {lead.source}
        </span>
        <a href={lead.source_url} target="_blank" rel="noopener noreferrer">
          <h2 className="mt-2 font-display text-3xl font-semibold leading-tight text-white sm:text-5xl">
            {lead.title}
          </h2>
        </a>
      </div>
    </main>
  )
}

/* TEMPLATE 6 — WORLD MONITOR (International-first rotating live monitor) */
export function WorldMonitor({
  streams,
  activeIndex,
}: {
  streams: { tamil_nadu: Article[]; india: Article[]; world: Article[]; biz_tech: Article[] }
  activeIndex: number
}) {
  const worldPool = streams.world.length > 0 ? streams.world : streams.india
  const lead = worldPool.length > 0 ? worldPool[activeIndex % worldPool.length] : null
  const indiaVisible = windowSlice(streams.india, activeIndex, 3)
  const tnVisible = windowSlice(streams.tamil_nadu, activeIndex, 3)

  return (
    <main className="grid flex-1 grid-cols-1 lg:grid-cols-12">
      <div className="relative flex min-h-[320px] flex-col justify-end overflow-hidden border-b border-broadcast-divider lg:col-span-8 lg:border-b-0 lg:border-r">
        {lead ? (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={lead.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65 }}
                className="absolute inset-0"
              >
                <NewsImage article={lead} priority />
              </motion.div>
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
            <div className="relative z-10 p-6 sm:p-8">
              <span className="mb-2 inline-flex items-center gap-1.5 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-black">
                <Globe className="h-3 w-3" /> World Focus
              </span>
              <AnimatePresence mode="wait">
                <motion.div
                  key={lead.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.35 }}
                >
                  <a href={lead.source_url} target="_blank" rel="noopener noreferrer">
                    <h2 className="font-display text-2xl font-bold text-white hover:text-broadcast-blue sm:text-4xl">
                      {lead.title}
                    </h2>
                  </a>
                  <p className="mt-2 text-xs text-white/75">
                    {lead.source} • {fmtTime(lead.published_at)} IST
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-broadcast-muted">
            Awaiting live international coverage...
          </div>
        )}
      </div>

      <div className="flex flex-col divide-y divide-broadcast-divider bg-broadcast-secondary/60 lg:col-span-4">
        <div className="p-3">
          <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.2em] text-broadcast-green">
            <span>India Secondary</span>
            <span className="tabular-nums text-broadcast-muted">{streams.india.length} LIVE</span>
          </div>
          <div className="flex flex-col gap-2">
            {indiaVisible.map((item) => (
              <a
                key={item.id}
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-broadcast-blue"
              >
                <div className="aspect-video w-16 shrink-0 overflow-hidden rounded-sm bg-broadcast-bg">
                  <NewsImage article={item} compact />
                </div>
                <span className="line-clamp-2 text-xs font-semibold">{item.title}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="p-3">
          <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.2em] text-broadcast-blue">
            <span>Tamil Nadu Stream</span>
            <span className="tabular-nums text-broadcast-muted">{streams.tamil_nadu.length} LIVE</span>
          </div>
          <div className="flex flex-col gap-2">
            {tnVisible.map((item) => (
              <a
                key={item.id}
                href={item.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-broadcast-blue"
              >
                <div className="aspect-video w-16 shrink-0 overflow-hidden rounded-sm bg-broadcast-bg">
                  <NewsImage article={item} compact />
                </div>
                <span className="line-clamp-2 text-xs font-semibold">{item.title}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}

/* TEMPLATE 7 — BIG SCREEN (2×2 full-screen live wall: TN, India, World & Tech/Other) */
export function BigScreenQuad({
  streams,
  activeIndex,
}: {
  streams: { tamil_nadu: Article[]; india: Article[]; world: Article[]; biz_tech: Article[] }
  activeIndex: number
}) {
  const [focusedLabel, setFocusedLabel] = useState<string | null>(null)

  const quadrants = [
    { label: 'TAMIL NADU NEWS', badge: 'bg-broadcast-blue text-white', items: streams.tamil_nadu, offset: 0 },
    { label: 'INDIA NEWS', badge: 'bg-broadcast-green text-black', items: streams.india, offset: 1 },
    { label: 'WORLD NEWS', badge: 'bg-amber-500 text-black', items: streams.world, offset: 2 },
    { label: 'TECHNOLOGY & OTHER NEWS', badge: 'bg-purple-500 text-white', items: streams.biz_tech, offset: 3 },
  ]

  const visibleQuadrants = focusedLabel
    ? quadrants.filter((q) => q.label === focusedLabel)
    : quadrants

  return (
    <main
      className={`grid flex-1 gap-px bg-broadcast-divider ${
        focusedLabel ? 'grid-cols-1 grid-rows-1' : 'grid-cols-1 md:grid-cols-2 md:grid-rows-2'
      }`}
    >
      {visibleQuadrants.map((q) => {
        const item = q.items.length > 0 ? q.items[(activeIndex + q.offset) % q.items.length] : null
        const isFocused = Boolean(focusedLabel)
        return (
          <section
            key={q.label}
            onClick={() => {
              if (!isFocused) setFocusedLabel(q.label)
            }}
            className={`group relative flex flex-col justify-end overflow-hidden bg-broadcast-bg ${
              isFocused ? 'min-h-[420px]' : 'min-h-[240px] cursor-pointer'
            }`}
          >
            {item ? (
              <div className="flex h-full w-full flex-col justify-end">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0.3, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6 }}
                    className="absolute inset-0"
                  >
                    <NewsImage article={item} priority />
                  </motion.div>
                </AnimatePresence>
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/15" />

                <div className="relative z-10 flex items-center justify-between px-4 pt-3 sm:px-6 sm:pt-4">
                  <span className={`rounded px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] shadow ${q.badge}`}>
                    {q.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white/80">
                      {((activeIndex + q.offset) % q.items.length) + 1} / {q.items.length}
                    </span>
                    {isFocused && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setFocusedLabel(null)
                        }}
                        className="inline-flex items-center gap-1 rounded bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ring-1 ring-white/25 transition hover:bg-broadcast-blue"
                      >
                        <Minimize2 className="h-3 w-3" /> Back to 4-Topic Wall
                      </button>
                    )}
                  </div>
                </div>

                <div className={`relative z-10 mt-auto ${isFocused ? 'max-w-5xl p-6 sm:p-10' : 'p-4 sm:p-5'}`}>
                  <h2
                    className={`font-display font-bold leading-snug text-white drop-shadow ${
                      isFocused
                        ? 'text-2xl sm:text-4xl xl:text-5xl'
                        : 'line-clamp-2 text-lg sm:text-xl xl:text-2xl group-hover:text-broadcast-blue'
                    }`}
                  >
                    {item.title}
                  </h2>
                  {isFocused && item.description && (
                    <p className="mt-3 line-clamp-3 max-w-3xl text-sm text-white/80 sm:text-base">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/80 sm:text-sm">
                    <span className="font-semibold">{item.source}</span>
                    <span className="tabular-nums">{fmtTime(item.published_at)} IST</span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-semibold text-broadcast-blue hover:underline"
                    >
                      Original report <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-broadcast-muted">
                <span className={`mb-2 rounded px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] ${q.badge}`}>
                  {q.label}
                </span>
                <span className="text-xs">Awaiting live updates...</span>
                {isFocused && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFocusedLabel(null)
                    }}
                    className="mt-3 inline-flex items-center gap-1 rounded bg-broadcast-panel px-3 py-1 text-xs font-semibold text-white hover:bg-broadcast-blue"
                  >
                    <Minimize2 className="h-3 w-3" /> Back to 4-Topic Wall
                  </button>
                )}
              </div>
            )}
          </section>
        )
      })}
    </main>
  )
}
