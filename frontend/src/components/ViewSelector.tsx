import { AnimatePresence, motion } from 'framer-motion'
import { Check, LayoutGrid, X } from 'lucide-react'

export type BroadcastViewId = 'classic' | 'grid' | 'breaking' | 'info_wall' | 'cinema' | 'world' | 'bigscreen'

interface ViewMeta {
  id: BroadcastViewId
  key: string
  name: string
  desc: string
  preview: string
}

export const BROADCAST_VIEWS: ViewMeta[] = [
  { id: 'classic', key: '1', name: 'Classic Broadcast', desc: 'Split headline stage + 4 live streams + Visual Wall', preview: 'grid-cols-[2fr_1fr]' },
  { id: 'grid', key: '2', name: 'News Grid', desc: '6-panel visual news wall across TN, India & World', preview: 'grid-cols-3 grid-rows-2' },
  { id: 'breaking', key: '3', name: 'Breaking News', desc: 'Dramatic full-screen lead photograph & bold headline', preview: 'grid-cols-1' },
  { id: 'info_wall', key: '4', name: 'Information Wall', desc: 'Dense 4-column control-room live stream matrix', preview: 'grid-cols-4' },
  { id: 'cinema', key: '5', name: 'Minimal Cinema', desc: 'Full-bleed cinematic photography with clean typography', preview: 'grid-cols-1' },
  { id: 'world', key: '6', name: 'World Monitor', desc: 'International-first layout with India & TN streams', preview: 'grid-cols-[2fr_1fr]' },
  { id: 'bigscreen', key: '7', name: 'Big Screen (4 Topics)', desc: '2×2 full-screen live wall: TN, India, World & Tech', preview: 'grid-cols-2 grid-rows-2' },
]

interface ViewSelectorProps {
  open: boolean
  activeView: BroadcastViewId
  onSelect: (view: BroadcastViewId) => void
  onClose: () => void
}

export function ViewSelector({ open, activeView, onSelect, onClose }: ViewSelectorProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-lg border border-broadcast-divider bg-broadcast-secondary shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-broadcast-divider px-5 py-3.5">
              <div className="flex items-center gap-2">
                <LayoutGrid className="h-4 w-4 text-broadcast-blue" />
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-broadcast-text">
                  Broadcast View Templates
                </h2>
              </div>
              <button
                onClick={onClose}
                className="rounded p-1 text-broadcast-muted transition hover:bg-broadcast-panel hover:text-white"
                aria-label="Close view selector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {BROADCAST_VIEWS.map((view) => {
                const isActive = view.id === activeView
                return (
                  <button
                    key={view.id}
                    onClick={() => {
                      onSelect(view.id)
                      onClose()
                    }}
                    className={`group flex flex-col rounded-md border p-3 text-left transition ${
                      isActive
                        ? 'border-broadcast-blue bg-broadcast-blue/10 ring-1 ring-broadcast-blue/50'
                        : 'border-broadcast-divider bg-broadcast-panel/70 hover:border-broadcast-blue/60'
                    }`}
                  >
                    {/* Mini layout wireframe preview */}
                    <div className={`mb-2.5 grid h-14 w-full gap-1 rounded bg-broadcast-bg p-1.5 ${view.preview}`}>
                      {view.id === 'classic' && (
                        <>
                          <div className="rounded-sm bg-broadcast-blue/40" />
                          <div className="flex flex-col gap-0.5">
                            <div className="flex-1 rounded-sm bg-broadcast-divider" />
                            <div className="flex-1 rounded-sm bg-broadcast-divider" />
                          </div>
                        </>
                      )}
                      {view.id === 'grid' &&
                        Array.from({ length: 6 }).map((_, i) => (
                          <div key={i} className="rounded-sm bg-broadcast-blue/30" />
                        ))}
                      {view.id === 'breaking' && <div className="rounded-sm bg-broadcast-red/50" />}
                      {view.id === 'info_wall' &&
                        Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="rounded-sm bg-broadcast-green/35" />
                        ))}
                      {view.id === 'cinema' && <div className="rounded-sm bg-white/25" />}
                      {view.id === 'world' && (
                        <>
                          <div className="rounded-sm bg-amber-400/40" />
                          <div className="flex flex-col gap-0.5">
                            <div className="flex-1 rounded-sm bg-broadcast-green/35" />
                            <div className="flex-1 rounded-sm bg-broadcast-blue/35" />
                          </div>
                        </>
                      )}
                      {view.id === 'bigscreen' &&
                        Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="rounded-sm bg-broadcast-blue/35" />
                        ))}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-broadcast-text">{view.name}</span>
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-broadcast-bg px-1.5 py-0.5 text-[9px] font-bold text-broadcast-muted">
                          {view.key}
                        </span>
                        {isActive && <Check className="h-3.5 w-3.5 text-broadcast-blue" />}
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-broadcast-muted">{view.desc}</p>
                  </button>
                )
              })}
            </div>

            <div className="border-t border-broadcast-divider bg-broadcast-bg/70 px-5 py-2 text-[10px] text-broadcast-muted">
              Press keys <strong className="text-broadcast-text">1–6</strong> to switch instantly • <strong className="text-broadcast-text">Esc</strong> to close • Saved automatically
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
