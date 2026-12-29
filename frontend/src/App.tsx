import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MusicMode, useBroadcastAudio } from './audio/useBroadcastAudio'
import { useNarration } from './audio/useNarration'
import { BottomInfoBar } from './components/BottomInfoBar'
import { BottomTicker } from './components/BottomTicker'
import { BreakingBanner } from './components/BreakingBanner'
import { BroadcastHeader } from './components/BroadcastHeader'
import { LiveStreamsPanel } from './components/LiveStreamsPanel'
import { MainHeadlineStage } from './components/MainHeadlineStage'
import { NarrationPanel } from './components/NarrationPanel'
import { BroadcastViewId, BROADCAST_VIEWS, ViewSelector } from './components/ViewSelector'
import { VisualNewsStrip } from './components/VisualNewsStrip'
import {
  BreakingNewsLayout,
  InformationWall,
  MinimalCinema,
  NewsGrid,
  WorldMonitor,
} from './components/templates/BroadcastTemplates'
import { useBroadcastStream } from './hooks/useBroadcastStream'
import { useISTClock } from './hooks/useISTClock'

const VIEW_STORAGE_KEY = 'newsroom247_active_view'

export default function App() {
  const clock = useISTClock()
  const audio = useBroadcastAudio()

  const [language, setLanguage] = useState<'all' | 'en' | 'ta'>('all')
  const [paused, setPaused] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [viewSelectorOpen, setViewSelectorOpen] = useState(false)
  const [narrationOpen, setNarrationOpen] = useState(false)
  const [activeView, setActiveView] = useState<BroadcastViewId>(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY) as BroadcastViewId | null
      if (saved && BROADCAST_VIEWS.some((v) => v.id === saved)) return saved
    } catch {
      // ignore
    }
    return 'classic'
  })

  const { snapshot, connection, refresh } = useBroadcastStream(language)

  const featured = snapshot?.featured ?? []
  const breaking = snapshot?.breaking ?? []
  const ticker = snapshot?.ticker ?? []
  const streams = snapshot?.streams ?? {
    tamil_nadu: [],
    india: [],
    world: [],
    biz_tech: [],
  }

  const narration = useNarration({
    language,
    breaking,
    featured,
    onDuckChange: audio.setDucked,
    onBreakingSting: audio.triggerBreakingSting,
  })

  // Persist selected template
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, activeView)
    } catch {
      // ignore
    }
  }, [activeView])

  // Trigger original breaking-news audio sting only when a NEW breaking story arrives
  const lastBreakingIdRef = useRef<string | null>(null)
  useEffect(() => {
    const topId = breaking[0]?.id ?? null
    if (topId && lastBreakingIdRef.current && topId !== lastBreakingIdRef.current) {
      audio.triggerBreakingSting()
    }
    lastBreakingIdRef.current = topId
  }, [breaking, audio])

  // Rotate live stories across ALL 6 templates every 5 seconds
  useEffect(() => {
    if (paused) return
    const id = window.setInterval(() => {
      setActiveIndex((prev) => prev + 1)
    }, 5000)
    return () => window.clearInterval(id)
  }, [paused])

  // Keyboard shortcuts: 1-6 switch templates, Escape closes selector
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'Escape') {
        setViewSelectorOpen(false)
        return
      }
      const matched = BROADCAST_VIEWS.find((v) => v.key === e.key)
      if (matched) {
        setActiveView(matched.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Fullscreen listener
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.()
    } else {
      await document.exitFullscreen?.()
    }
  }

  const cycleMusicMode = () => {
    const order: MusicMode[] = ['normal', 'calm', 'silent']
    const next = order[(order.indexOf(audio.mode) + 1) % order.length]
    audio.setMode(next)
  }

  const coverageLabel =
    language === 'ta' ? 'TAMIL EDITION' : language === 'en' ? 'ENGLISH EDITION' : 'TN • IN • WORLD'

  return (
    <div className="broadcast-grid-bg flex min-h-screen flex-col bg-broadcast-bg text-broadcast-text">
      <BroadcastHeader
        time={clock.time}
        date={clock.date}
        coverageLabel={coverageLabel}
        connection={connection}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        language={language}
        onChangeLanguage={setLanguage}
        soundEnabled={audio.enabled}
        onToggleSound={audio.toggleEnabled}
        musicMode={audio.mode}
        onCycleMusicMode={cycleMusicMode}
        onOpenViewSelector={() => setViewSelectorOpen(true)}
        narrationEnabled={narration.enabled}
        onOpenNarration={() => setNarrationOpen(true)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      {activeView !== 'cinema' && <BreakingBanner items={breaking} paused={paused} />}

      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-1 flex-col"
        >
          {activeView === 'classic' && (
            <>
              <main className="flex flex-1 flex-col lg:flex-row">
                <MainHeadlineStage
                  articles={featured}
                  activeIndex={activeIndex}
                  onSelectIndex={setActiveIndex}
                  connection={connection}
                />
                <LiveStreamsPanel streams={streams} paused={paused} />
              </main>
              <VisualNewsStrip items={ticker.slice(0, 14)} paused={paused} />
            </>
          )}

          {activeView === 'grid' && (
            <NewsGrid items={featured.length >= 6 ? featured : ticker} activeIndex={activeIndex} />
          )}
          {activeView === 'breaking' && (
            <BreakingNewsLayout breaking={breaking} featured={featured} activeIndex={activeIndex} />
          )}
          {activeView === 'info_wall' && (
            <InformationWall streams={streams} activeIndex={activeIndex} />
          )}
          {activeView === 'cinema' && (
            <MinimalCinema articles={featured} activeIndex={activeIndex} />
          )}
          {activeView === 'world' && (
            <WorldMonitor streams={streams} activeIndex={activeIndex} />
          )}
        </motion.div>
      </AnimatePresence>

      <BottomTicker items={ticker} paused={paused} />
      <BottomInfoBar
        time={clock.time}
        stats={snapshot?.stats}
        connection={connection}
        onRefresh={refresh}
      />

      <ViewSelector
        open={viewSelectorOpen}
        activeView={activeView}
        onSelect={setActiveView}
        onClose={() => setViewSelectorOpen(false)}
      />

      <NarrationPanel
        open={narrationOpen}
        onClose={() => setNarrationOpen(false)}
        language={language}
        narration={narration}
      />
    </div>
  )
}
