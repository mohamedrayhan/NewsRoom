import { useEffect, useState } from 'react'

interface ISTClockState {
  time: string
  date: string
}

function formatIST(now: Date): ISTClockState {
  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now)

  const date = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(now)
    .toUpperCase()

  return { time, date }
}

export function useISTClock(): ISTClockState {
  const [clock, setClock] = useState<ISTClockState>(() => formatIST(new Date()))

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatIST(new Date()))
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  return clock
}
