import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Mic, MicOff, Play, Square, Volume2, X } from 'lucide-react'

interface NarrationPanelProps {
  open: boolean
  onClose: () => void
  language: 'all' | 'en' | 'ta'
  narration: {
    supported: boolean
    enabled: boolean
    isSpeaking: boolean
    currentHeadline: string | null
    voices: SpeechSynthesisVoice[]
    selectedVoiceURI: string
    rate: number
    volume: number
    intervalMinutes: number
    secondsToNext: number
    missingTamilVoice: boolean
    toggleEnabled: () => void
    setSelectedVoiceURI: (uri: string) => void
    setRate: (r: number) => void
    setVolume: (v: number) => void
    setIntervalMinutes: (m: number) => void
    readNow: () => void
    stop: () => void
    testVoice: () => void
  }
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function NarrationPanel({ open, onClose, language, narration }: NarrationPanelProps) {
  const relevantVoices = narration.voices.filter((v) =>
    language === 'ta'
      ? v.lang.toLowerCase().startsWith('ta')
      : language === 'en'
      ? v.lang.toLowerCase().startsWith('en')
      : v.lang.toLowerCase().startsWith('ta') || v.lang.toLowerCase().startsWith('en')
  )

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
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-lg border border-broadcast-divider bg-broadcast-secondary shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-broadcast-divider px-4 py-3">
              <div className="flex items-center gap-2">
                <Mic className={`h-4 w-4 ${narration.enabled ? 'text-broadcast-green' : 'text-broadcast-muted'}`} />
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-broadcast-text">
                  Hybrid Voice Narration
                </h2>
              </div>
              <button
                onClick={onClose}
                className="rounded p-1 text-broadcast-muted transition hover:bg-broadcast-panel hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-4 text-xs">
              {!narration.supported && (
                <div className="rounded border border-broadcast-red/40 bg-broadcast-red/10 p-2.5 text-broadcast-red">
                  Web Speech API is not supported in this browser.
                </div>
              )}

              {narration.missingTamilVoice && language === 'ta' && (
                <div className="flex items-start gap-2 rounded border border-broadcast-green/40 bg-broadcast-green/10 p-2.5 text-broadcast-green">
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Using backend <strong>Microsoft Neural Tamil voice</strong> (<code>ta-IN-PallaviNeural</code>) — no browser voice pack required.</span>
                </div>
              )}

              {/* Primary actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={narration.toggleEnabled}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-bold uppercase tracking-wider transition ${
                    narration.enabled
                      ? 'bg-broadcast-green text-black'
                      : 'border border-broadcast-divider bg-broadcast-panel text-broadcast-text hover:border-broadcast-blue'
                  }`}
                >
                  {narration.enabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  {narration.enabled ? 'Narration ON' : 'Narration OFF'}
                </button>
                <button
                  onClick={narration.readNow}
                  disabled={!narration.enabled}
                  className="inline-flex items-center gap-1 rounded border border-broadcast-blue/50 bg-broadcast-blue/15 px-2.5 py-1.5 font-semibold text-broadcast-blue transition hover:bg-broadcast-blue hover:text-white disabled:opacity-40"
                >
                  <Play className="h-3 w-3" /> Read Bulletin
                </button>
                <button
                  onClick={narration.stop}
                  className="inline-flex items-center gap-1 rounded border border-broadcast-divider bg-broadcast-panel px-2.5 py-1.5 font-semibold text-broadcast-muted hover:text-white"
                >
                  <Square className="h-3 w-3" /> Stop
                </button>
                <button
                  onClick={narration.testVoice}
                  className="inline-flex items-center gap-1 rounded border border-broadcast-divider bg-broadcast-panel px-2.5 py-1.5 font-semibold text-broadcast-muted hover:text-white"
                >
                  <Volume2 className="h-3 w-3" /> Test Voice
                </button>
              </div>

              {/* Currently spoken & countdown */}
              <div className="rounded border border-broadcast-divider bg-broadcast-bg p-3">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-broadcast-muted">
                  <span>{narration.isSpeaking ? 'Speaking Now' : 'Next Bulletin In'}</span>
                  <span className="tabular-nums text-broadcast-blue">
                    {narration.enabled ? formatCountdown(narration.secondsToNext) : 'OFF'}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-broadcast-text">
                  {narration.currentHeadline || 'Waiting for next scheduled bulletin or breaking news event.'}
                </p>
              </div>

              {/* Voice selector */}
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-broadcast-muted">
                  Voice ({relevantVoices.length} compatible)
                </label>
                <select
                  value={narration.selectedVoiceURI}
                  onChange={(e) => narration.setSelectedVoiceURI(e.target.value)}
                  className="w-full rounded border border-broadcast-divider bg-broadcast-bg px-2.5 py-1.5 text-xs text-broadcast-text"
                >
                  <option value="">Auto (prefer ta-IN / en-IN)</option>
                  {relevantVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>

              {/* Sliders */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-broadcast-muted">
                    Speed {narration.rate.toFixed(1)}x
                  </label>
                  <input
                    type="range"
                    min="0.7"
                    max="1.4"
                    step="0.1"
                    value={narration.rate}
                    onChange={(e) => narration.setRate(parseFloat(e.target.value))}
                    className="w-full accent-broadcast-blue"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-broadcast-muted">
                    Volume {Math.round(narration.volume * 100)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={narration.volume}
                    onChange={(e) => narration.setVolume(parseFloat(e.target.value))}
                    className="w-full accent-broadcast-green"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-broadcast-muted">
                    Every {narration.intervalMinutes}m
                  </label>
                  <input
                    type="range"
                    min="2"
                    max="15"
                    step="1"
                    value={narration.intervalMinutes}
                    onChange={(e) => narration.setIntervalMinutes(parseInt(e.target.value, 10))}
                    className="w-full accent-broadcast-red"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
