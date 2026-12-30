import { useCallback, useEffect, useRef, useState } from 'react'
import { Article } from '../types'

const PREFS_KEY = 'newsroom247_narration_prefs'
const HISTORY_KEY = 'newsroom247_narrated_ids'

const TA_INTROS = [
  'வணக்கம்! NEWSROOM 24/7 செய்தி அறிவிப்புகளுக்கு வரவேற்கிறோம். முதலில் முக்கிய செய்திகள்.',
  'NEWSROOM 24/7 நேரலைச் செய்திச் சுருக்கம். இன்றைய முக்கியத் தலைப்புகள்.',
]
const TA_OUTRO = 'இவை தற்போதைய முக்கிய செய்திகள். தொடர்ந்து இணைந்திருங்கள் NEWSROOM 24/7 உடன்.'

const EN_INTROS = [
  'Welcome to NEWSROOM 24/7. Here are the latest important headlines.',
  'This is your NEWSROOM 24/7 live bulletin. Top stories right now.',
]
const EN_OUTRO = 'That concludes this bulletin. Stay with NEWSROOM 24/7 for live updates.'

function hasTamilScript(text: string): boolean {
  return /[\u0B80-\u0BFF]/.test(text)
}

function loadHistory(): Set<string> {
  try {
    const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return new Set(Array.isArray(arr) ? arr.slice(-200) : [])
  } catch {
    return new Set()
  }
}

function saveHistory(set: Set<string>) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(Array.from(set).slice(-200)))
  } catch {
    // ignore
  }
}

export interface UseNarrationOptions {
  language: 'all' | 'en' | 'ta'
  breaking: Article[]
  featured: Article[]
  onDuckChange: (ducked: boolean) => void
  onBreakingSting: () => void
}

export function useNarration({
  language,
  breaking,
  featured,
  onDuckChange,
  onBreakingSting,
}: UseNarrationOptions) {
  const [enabled, setEnabled] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [currentHeadline, setCurrentHeadline] = useState<string | null>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('')
  const [rate, setRate] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
      return typeof saved.rate === 'number' ? saved.rate : 1.0
    } catch {
      return 1.0
    }
  })
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
      return typeof saved.volume === 'number' ? saved.volume : 1.0
    } catch {
      return 1.0
    }
  })
  const [intervalMinutes, setIntervalMinutes] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
      return typeof saved.intervalMinutes === 'number' ? saved.intervalMinutes : 7
    } catch {
      return 7
    }
  })
  const [secondsToNext, setSecondsToNext] = useState<number>(intervalMinutes * 60)
  const [missingTamilVoice, setMissingTamilVoice] = useState<boolean>(false)

  const narratedIdsRef = useRef<Set<string>>(loadHistory())
  const queueRef = useRef<{ text: string; lang: 'ta' | 'en'; articleId?: string }[]>([])
  const speakingRef = useRef<boolean>(false)
  const introIdxRef = useRef<number>(0)
  const lastBreakingRef = useRef<string | null>(null)

  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  // Load & track browser voices dynamically
  useEffect(() => {
    if (!supported) return
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices()
      setVoices(list)
      const hasTa = list.some((v) => v.lang.toLowerCase().startsWith('ta'))
      setMissingTamilVoice(!hasTa)
    }
    loadVoices()
    window.speechSynthesis.onvoiceschanged = loadVoices
    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [supported])

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ rate, volume, intervalMinutes }))
    } catch {
      // ignore
    }
  }, [rate, volume, intervalMinutes])

  const pickVoice = useCallback(
    (lang: 'ta' | 'en'): SpeechSynthesisVoice | null => {
      if (selectedVoiceURI) {
        const manual = voices.find((v) => v.voiceURI === selectedVoiceURI)
        if (manual && manual.lang.toLowerCase().startsWith(lang)) return manual
      }
      const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(lang))
      if (!candidates.length) return null

      // Prefer Natural / Neural / Online / Google voices over robotic local SAPI defaults
      const score = (v: SpeechSynthesisVoice) => {
        const n = v.name.toLowerCase()
        let s = 0
        if (v.lang.toLowerCase() === (lang === 'ta' ? 'ta-in' : 'en-in')) s += 4
        if (n.includes('natural')) s += 10
        if (n.includes('neural')) s += 10
        if (n.includes('online')) s += 6
        if (n.includes('google')) s += 5
        if (n.includes('microsoft')) s += 2
        return s
      }
      return [...candidates].sort((a, b) => score(b) - score(a))[0]
    },
    [voices, selectedVoiceURI]
  )

  const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:8000'
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null)

  const speakNext = useCallback(() => {
    const next = queueRef.current.shift()
    if (!next) {
      speakingRef.current = false
      setIsSpeaking(false)
      setCurrentHeadline(null)
      onDuckChange(false)
      return
    }

    speakingRef.current = true
    setIsSpeaking(true)
    setCurrentHeadline(next.text)
    onDuckChange(true)

    // Primary: Natural Microsoft Neural TTS via backend /api/tts (works for Tamil in ALL browsers!)
    const ttsUrl = `${apiBase}/api/tts?lang=${next.lang}&text=${encodeURIComponent(next.text.slice(0, 500))}`
    if (!ttsAudioRef.current) {
      ttsAudioRef.current = new Audio()
    }
    const el = ttsAudioRef.current
    el.pause()
    el.src = ttsUrl
    el.playbackRate = rate
    el.volume = volume
    el.onended = () => {
      if (next.articleId) {
        narratedIdsRef.current.add(next.articleId)
        saveHistory(narratedIdsRef.current)
      }
      speakNext()
    }
    el.onerror = () => {
      // Fallback to browser Web Speech API if backend TTS is unreachable
      if (!supported) {
        speakNext()
        return
      }
      const voice = pickVoice(next.lang)
      if (next.lang === 'ta' && !voice) {
        speakNext()
        return
      }
      const utter = new SpeechSynthesisUtterance(next.text)
      if (voice) utter.voice = voice
      utter.lang = next.lang === 'ta' ? 'ta-IN' : 'en-IN'
      utter.rate = rate
      utter.volume = volume
      utter.onend = () => speakNext()
      utter.onerror = () => speakNext()
      window.speechSynthesis.speak(utter)
    }
    el.play().catch(() => {
      el.onerror?.(new Event('error'))
    })
  }, [apiBase, supported, pickVoice, rate, volume, onDuckChange])

  const enqueueBulletin = useCallback(() => {
    if (!supported || !enabled) return
    const fresh = featured.filter((a) => !narratedIdsRef.current.has(a.id)).slice(0, 6)
    const chosen = fresh.length > 0 ? fresh : featured.slice(0, 5)
    if (!chosen.length) return

    const useTamil = language === 'ta'
    const introPool = useTamil ? TA_INTROS : EN_INTROS
    const intro = introPool[introIdxRef.current % introPool.length]
    introIdxRef.current += 1

    const items: { text: string; lang: 'ta' | 'en'; articleId?: string }[] = [
      { text: intro, lang: useTamil ? 'ta' : 'en' },
    ]
    chosen.forEach((a) => {
      const itemLang: 'ta' | 'en' = hasTamilScript(a.title) ? 'ta' : 'en'
      const body = a.description && a.description.trim() && a.description.trim().toLowerCase() !== a.title.trim().toLowerCase()
        ? `${a.title}. ${a.description.trim().slice(0, 260)}`
        : a.title
      items.push({ text: body, lang: itemLang, articleId: a.id })
    })
    items.push({ text: useTamil ? TA_OUTRO : EN_OUTRO, lang: useTamil ? 'ta' : 'en' })

    queueRef.current.push(...items)
    if (!speakingRef.current) speakNext()
  }, [supported, enabled, featured, language, speakNext])

  const stopAudioElement = useCallback(() => {
    const el = ttsAudioRef.current
    if (el) {
      el.onended = null
      el.onerror = null
      el.pause()
      el.currentTime = 0
      el.removeAttribute('src')
      el.load()
    }
  }, [])

  const stop = useCallback(() => {
    queueRef.current = []
    stopAudioElement()
    if (supported) {
      window.speechSynthesis.cancel()
    }
    speakingRef.current = false
    setIsSpeaking(false)
    setCurrentHeadline(null)
    onDuckChange(false)
  }, [supported, onDuckChange, stopAudioElement])

  const testVoice = useCallback(() => {
    const useTamil = language === 'ta'
    const text = useTamil
      ? 'வணக்கம். NEWSROOM 24/7 குரல் சோதனை வெற்றிகரமாக செயல்படுகிறது.'
      : 'Welcome to NEWSROOM 24/7. Voice narration test is active.'
    stopAudioElement()
    if (supported) window.speechSynthesis.cancel()
    queueRef.current = [{ text, lang: useTamil ? 'ta' : 'en' }]
    speakNext()
  }, [supported, language, speakNext, stopAudioElement])

  // Immediate Breaking News announcement (highest priority)
  useEffect(() => {
    if (!enabled || !breaking.length) return
    const top = breaking[0]
    if (top.id === lastBreakingRef.current || narratedIdsRef.current.has(top.id)) return
    lastBreakingRef.current = top.id

    const itemLang: 'ta' | 'en' = hasTamilScript(top.title) ? 'ta' : 'en'
    const prefix = itemLang === 'ta' ? 'அவசர செய்தி. ' : 'Breaking news. '
    onBreakingSting()
    queueRef.current.unshift({ text: prefix + top.title, lang: itemLang, articleId: top.id })
    if (!speakingRef.current) speakNext()
  }, [enabled, breaking, onBreakingSting, speakNext])

  // Scheduled bulletin countdown (single shared timer across all 6 templates)
  useEffect(() => {
    if (!enabled) {
      setSecondsToNext(intervalMinutes * 60)
      return
    }
    const id = window.setInterval(() => {
      setSecondsToNext((prev) => {
        if (prev <= 1) {
          enqueueBulletin()
          return intervalMinutes * 60
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [enabled, intervalMinutes, enqueueBulletin])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAudioElement()
      if (supported) window.speechSynthesis.cancel()
    }
  }, [supported, stopAudioElement])

  return {
    supported,
    enabled,
    isSpeaking,
    currentHeadline,
    voices,
    selectedVoiceURI,
    rate,
    volume,
    intervalMinutes,
    secondsToNext,
    missingTamilVoice,
    toggleEnabled: () => {
      if (enabled) {
        stop()
        setEnabled(false)
      } else {
        setEnabled(true)
      }
    },
    setSelectedVoiceURI,
    setRate,
    setVolume,
    setIntervalMinutes,
    readNow: enqueueBulletin,
    stop,
    testVoice,
  }
}
