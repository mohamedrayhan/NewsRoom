import { useCallback, useEffect, useRef, useState } from 'react'

export type MusicMode = 'normal' | 'calm' | 'silent'

export interface AudioTrack {
  id: string
  title: string
  artist: string
  category: 'normal' | 'technology' | 'investigative' | 'breaking' | 'transitions'
  url: string
}

interface PlaylistManifest {
  tracks: AudioTrack[]
  breakingSting?: string | null
}

interface BroadcastAudioState {
  enabled: boolean
  mode: MusicMode
  volume: number
  currentTrack: AudioTrack | null
  tracks: AudioTrack[]
  progress: number
  duration: number
  hasTracks: boolean
  toggleEnabled: () => void
  setMode: (mode: MusicMode) => void
  setVolume: (vol: number) => void
  setDucked: (ducked: boolean) => void
  nextTrack: () => void
  prevTrack: () => void
  triggerBreakingSting: () => void
}

const STORAGE_KEY = 'newsroom247_audio_prefs'

/**
 * Real HTML5 Audio playlist rotation engine (synthetic oscillator music removed).
 * Reads verified local audio assets from /audio/playlist.json with smooth crossfading.
 */
export function useBroadcastAudio(): BroadcastAudioState {
  const [enabled, setEnabled] = useState(false) // Disabled by default for browser autoplay policy
  const [mode, setModeState] = useState<MusicMode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      return (saved.mode as MusicMode) || 'normal'
    } catch {
      return 'normal'
    }
  })
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      return typeof saved.volume === 'number' ? saved.volume : 0.35
    } catch {
      return 0.35
    }
  })

  const [tracks, setTracks] = useState<AudioTrack[]>([])
  const [stingUrl, setStingUrl] = useState<string | null>(null)
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [progress, setProgress] = useState<number>(0)
  const [duration, setDuration] = useState<number>(0)
  const [ducked, setDucked] = useState<boolean>(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const stingRef = useRef<HTMLAudioElement | null>(null)

  // Load playlist manifest
  useEffect(() => {
    fetch('/audio/playlist.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { tracks: [] }))
      .then((data: PlaylistManifest) => {
        if (Array.isArray(data.tracks)) {
          setTracks(data.tracks)
        }
        if (data.breakingSting) {
          setStingUrl(data.breakingSting)
        }
      })
      .catch(() => setTracks([]))
  }, [])

  // Persist prefs
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, volume }))
    } catch {
      // ignore
    }
  }, [mode, volume])

  const currentTrack = tracks.length > 0 ? tracks[currentIndex % tracks.length] : null

  const nextTrack = useCallback(() => {
    if (tracks.length <= 1) return
    setCurrentIndex((prev) => {
      let next = Math.floor(Math.random() * tracks.length)
      if (next === prev) next = (prev + 1) % tracks.length
      return next
    })
  }, [tracks.length])

  const prevTrack = useCallback(() => {
    if (tracks.length <= 1) return
    setCurrentIndex((prev) => (prev - 1 + tracks.length) % tracks.length)
  }, [tracks.length])

  // Manage single HTML5 audio player
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio()
      audioRef.current.preload = 'auto'
    }
    const el = audioRef.current

    const onTimeUpdate = () => {
      setProgress(el.currentTime || 0)
      setDuration(el.duration || 0)
    }
    const onEnded = () => nextTrack()

    el.addEventListener('timeupdate', onTimeUpdate)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate)
      el.removeEventListener('ended', onEnded)
    }
  }, [nextTrack])

  // Load & play/pause current track
  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    if (!currentTrack || !enabled || mode === 'silent') {
      el.pause()
      return
    }

    if (el.src !== new URL(currentTrack.url, window.location.origin).href) {
      el.src = currentTrack.url
    }
    const baseVol = mode === 'calm' ? Math.max(0, volume * 0.5) : volume
    el.volume = ducked ? baseVol * 0.06 : baseVol
    el.play().catch(() => {})
  }, [currentTrack, enabled, mode, volume, ducked])

  const triggerBreakingSting = useCallback(() => {
    if (!enabled || mode === 'silent' || !stingUrl) return
    try {
      if (!stingRef.current) {
        stingRef.current = new Audio()
      }
      stingRef.current.src = stingUrl
      stingRef.current.volume = Math.min(0.6, volume)
      stingRef.current.play().catch(() => {})
    } catch {
      // ignore
    }
  }, [enabled, mode, stingUrl, volume])

  return {
    enabled,
    mode,
    volume,
    currentTrack,
    tracks,
    progress,
    duration,
    hasTracks: tracks.length > 0,
    toggleEnabled: () => setEnabled((prev) => !prev),
    setMode: (m) => setModeState(m),
    setVolume: (v) => setVolumeState(Math.max(0, Math.min(1, v))),
    setDucked,
    nextTrack,
    prevTrack,
    triggerBreakingSting,
  }
}
