import { useCallback, useEffect, useRef, useState } from 'react'
import { BroadcastSnapshot, ConnectionState } from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:8000'

export function useBroadcastStream(language: 'all' | 'en' | 'ta') {
  const [snapshot, setSnapshot] = useState<BroadcastSnapshot | null>(null)
  const [connection, setConnection] = useState<ConnectionState>('connecting')
  const [error, setError] = useState<string | null>(null)
  const retryTimer = useRef<number | null>(null)

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/broadcast?lang=${language}`, {
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: BroadcastSnapshot = await res.json()
      setSnapshot(data)
      setError(null)
      setConnection('live')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Feed temporarily unreachable')
      setConnection((prev) => (prev === 'live' ? 'reconnecting' : 'offline'))
    }
  }, [language])

  useEffect(() => {
    fetchSnapshot()
    const pollId = window.setInterval(fetchSnapshot, 60_000)
    return () => window.clearInterval(pollId)
  }, [fetchSnapshot])

  useEffect(() => {
    let es: EventSource | null = null
    let closed = false

    const connect = () => {
      if (closed) return
      try {
        es = new EventSource(`${API_BASE}/api/stream`)
        es.onopen = () => {
          setConnection('live')
          setError(null)
        }
        es.addEventListener('snapshot', () => {
          // Refetch filtered by the user's current language preference
          fetchSnapshot()
        })
        es.onerror = () => {
          setConnection('reconnecting')
          es?.close()
          if (!closed) {
            retryTimer.current = window.setTimeout(connect, 5000)
          }
        }
      } catch {
        setConnection('offline')
      }
    }

    connect()

    return () => {
      closed = true
      es?.close()
      if (retryTimer.current) window.clearTimeout(retryTimer.current)
    }
  }, [fetchSnapshot])

  return { snapshot, connection, error, refresh: fetchSnapshot }
}
