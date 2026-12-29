import { AlertTriangle, ExternalLink } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Article } from '../types'
import { NewsImage } from './NewsImage'

interface BreakingBannerProps {
  items: Article[]
  paused: boolean
}

function formatISTTime(iso: string): string {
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

export function BreakingBanner({ items, paused }: BreakingBannerProps) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (items.length <= 1 || paused) return
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length)
    }, 7000)
    return () => window.clearInterval(id)
  }, [items.length, paused])

  if (!items.length) {
    return null
  }

  const current = items[index % items.length]

  return (
    <div className="relative flex items-center overflow-hidden border-b border-broadcast-red/70 bg-broadcast-red text-white shadow-[0_4px_24px_rgba(227,41,54,0.35)]">
      <div className="flex shrink-0 items-center gap-2 self-stretch bg-[#9e141e] px-3 py-2 text-xs font-extrabold uppercase tracking-[0.18em] sm:px-4">
        <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
        <span>Breaking News</span>
      </div>

      {current.image_url && (
        <div className="hidden h-9 w-16 shrink-0 overflow-hidden border-r border-white/20 bg-black/30 sm:block">
          <NewsImage article={current} compact priority />
        </div>
      )}

      <div className="min-w-0 flex-1 overflow-hidden px-3 py-2 sm:px-4">
        <AnimatePresence mode="wait">
          <motion.a
            key={current.id}
            href={current.source_url}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -40, opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex items-center justify-between gap-3 truncate text-sm font-bold hover:underline sm:text-base"
          >
            <span className="truncate">{current.title}</span>
            <span className="hidden shrink-0 items-center gap-2 text-xs font-semibold text-white/85 md:flex">
              <span className="rounded bg-black/25 px-1.5 py-0.5 uppercase tracking-wider">
                {current.verification_status === 'corroborated' ? 'Multi-Source' : 'Developing'}
              </span>
              <span>{current.source}</span>
              <span className="tabular-nums opacity-80">{formatISTTime(current.published_at)} IST</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </span>
          </motion.a>
        </AnimatePresence>
      </div>
    </div>
  )
}
