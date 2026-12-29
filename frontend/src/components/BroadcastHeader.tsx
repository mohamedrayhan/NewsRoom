import { LayoutGrid, Maximize2, Mic, Minimize2, Music, Pause, Play, Radio, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react'
import { ConnectionState } from '../types'
import { MusicMode } from '../audio/useBroadcastAudio'

interface BroadcastHeaderProps {
  time: string
  date: string
  coverageLabel: string
  connection: ConnectionState
  paused: boolean
  onTogglePause: () => void
  language: 'all' | 'en' | 'ta'
  onChangeLanguage: (lang: 'all' | 'en' | 'ta') => void
  soundEnabled: boolean
  onToggleSound: () => void
  musicMode: MusicMode
  onCycleMusicMode: () => void
  onOpenViewSelector: () => void
  narrationEnabled: boolean
  onOpenNarration: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
}

export function BroadcastHeader({
  time,
  date,
  coverageLabel,
  connection,
  paused,
  onTogglePause,
  language,
  onChangeLanguage,
  soundEnabled,
  onToggleSound,
  musicMode,
  onCycleMusicMode,
  onOpenViewSelector,
  narrationEnabled,
  onOpenNarration,
  isFullscreen,
  onToggleFullscreen,
}: BroadcastHeaderProps) {
  const isOnline = connection === 'live'
  const connLabel =
    connection === 'live'
      ? 'FEED LIVE'
      : connection === 'reconnecting'
      ? 'RECONNECTING'
      : connection === 'connecting'
      ? 'CONNECTING'
      : 'OFFLINE'

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-broadcast-divider bg-broadcast-secondary/95 px-4 py-2.5 backdrop-blur-md">
      {/* Brand & Live badge */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-broadcast-red text-white shadow-[0_0_16px_rgba(227,41,54,0.45)]">
            <Radio className="h-4 w-4" />
          </div>
          <div className="leading-none">
            <h1 className="font-display text-lg font-bold tracking-wider text-broadcast-text sm:text-xl">
              NEWSROOM <span className="text-broadcast-red">24/7</span>
            </h1>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-broadcast-muted">
              TAMIL NADU • INDIA • WORLD
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded bg-broadcast-red/15 px-2.5 py-1 text-[11px] font-bold tracking-widest text-broadcast-red ring-1 ring-broadcast-red/40">
          <span className="h-2 w-2 animate-pulse rounded-full bg-broadcast-red" />
          LIVE
        </span>

        <span className="hidden rounded border border-broadcast-divider bg-broadcast-panel px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-broadcast-blue md:inline-flex">
          {coverageLabel}
        </span>
      </div>

      {/* Controls & IST Clock */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Language Toggle */}
        <div className="flex overflow-hidden rounded border border-broadcast-divider bg-broadcast-bg text-[11px] font-semibold">
          {(['all', 'en', 'ta'] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => onChangeLanguage(lang)}
              className={`px-2 py-1 transition-colors ${
                language === lang
                  ? 'bg-broadcast-blue text-white'
                  : 'text-broadcast-muted hover:text-broadcast-text'
              }`}
              title={`Language: ${lang.toUpperCase()}`}
            >
              {lang === 'all' ? 'ALL' : lang === 'en' ? 'EN' : 'தமிழ்'}
            </button>
          ))}
        </div>

        <button
          onClick={onTogglePause}
          className="flex h-7 w-7 items-center justify-center rounded border border-broadcast-divider bg-broadcast-panel text-broadcast-muted transition hover:text-broadcast-text"
          title={paused ? 'Resume tickers' : 'Pause tickers'}
          aria-label={paused ? 'Resume tickers' : 'Pause tickers'}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>

        <button
          onClick={onOpenViewSelector}
          className="inline-flex h-7 items-center gap-1.5 rounded border border-broadcast-blue/40 bg-broadcast-blue/10 px-2.5 text-[10px] font-bold uppercase tracking-wider text-broadcast-blue transition hover:bg-broadcast-blue hover:text-white"
          title="Switch broadcast view template (1–6)"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">View</span>
        </button>

        <button
          onClick={onOpenNarration}
          className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[10px] font-bold uppercase transition ${
            narrationEnabled
              ? 'border-broadcast-green/50 bg-broadcast-green/15 text-broadcast-green'
              : 'border-broadcast-divider bg-broadcast-panel text-broadcast-muted hover:text-broadcast-text'
          }`}
          title="Hybrid Voice Narration (Web Speech API)"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Voice</span>
        </button>

        <button
          onClick={onToggleSound}
          className="inline-flex h-7 items-center gap-1 rounded border border-broadcast-divider bg-broadcast-panel px-2 text-[10px] font-bold uppercase text-broadcast-muted transition hover:text-broadcast-text"
          title={soundEnabled ? 'Disable broadcast music' : 'Enable original background music'}
          aria-label="Toggle broadcast music"
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-broadcast-green" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span className="hidden md:inline">{soundEnabled ? musicMode : 'OFF'}</span>
        </button>

        {soundEnabled && (
          <button
            onClick={onCycleMusicMode}
            className="hidden h-7 w-7 items-center justify-center rounded border border-broadcast-divider bg-broadcast-panel text-broadcast-green transition hover:text-white sm:flex"
            title={`Music mode: ${musicMode} (click to cycle)`}
          >
            <Music className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          onClick={onToggleFullscreen}
          className="hidden h-7 w-7 items-center justify-center rounded border border-broadcast-divider bg-broadcast-panel text-broadcast-muted transition hover:text-broadcast-text sm:flex"
          title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          aria-label="Toggle fullscreen"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>

        {/* Connection status */}
        <div
          className={`hidden items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-bold tracking-wider lg:flex ${
            isOnline
              ? 'border-broadcast-green/30 bg-broadcast-green/10 text-broadcast-green'
              : 'border-broadcast-red/30 bg-broadcast-red/10 text-broadcast-red'
          }`}
        >
          {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {connLabel}
        </div>

        {/* IST Clock */}
        <div className="border-l border-broadcast-divider pl-3 text-right leading-tight">
          <div className="tabular-nums font-display text-base font-bold tracking-wide text-broadcast-text sm:text-lg">
            {time} <span className="text-[10px] font-semibold text-broadcast-muted">IST</span>
          </div>
          <div className="tabular-nums text-[10px] font-medium tracking-wider text-broadcast-muted">
            {date}
          </div>
        </div>
      </div>
    </header>
  )
}
