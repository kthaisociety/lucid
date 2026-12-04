import { useEffect, useState } from 'react'
import sky from '../assets/vice-sky.svg'
import { VICE_MOMENT, type ViceMoment } from '../vice'

const lasts = { passed: 4500, wasted: 3000, loading: 7000 }
// On the loading screen, when the bar is full and the mission passed; index.css times the same.
const LOADED_MS = 3000

// The Vice theme's big moments across the screen (src/vice.ts): a few seconds each, or until clicked.
export default function ViceMoments() {
  const [moment, setMoment] = useState<ViceMoment | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const show = (e: Event) => {
      const next = (e as CustomEvent<ViceMoment>).detail
      setMoment(next)
      clearTimeout(timer)
      timer = setTimeout(() => setMoment(null), lasts[next.kind])
    }
    window.addEventListener(VICE_MOMENT, show)
    return () => {
      window.removeEventListener(VICE_MOMENT, show)
      clearTimeout(timer)
    }
  }, [])
  if (!moment) return null

  if (moment.kind === 'loading') {
    return (
      <div role="status" onClick={() => setMoment(null)} className="vice-loading fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden p-6">
        <MoneyRain after={LOADED_MS} />
        <img src={sky} alt="" className="vice-scene w-72 max-w-full" />
        <p className="vice-neon">Lucia</p>
        <div className="h-1.5 w-64 overflow-hidden rounded-full bg-white/15">
          <div className="vice-loading-bar h-full rounded-full" />
        </div>
        <div className="vice-loaded flex flex-col items-center gap-1">
          <p className="vice-passed">Mission passed!</p>
          <p className="vice-respect">Respect +</p>
        </div>
        <p className="vice-tip max-w-xs text-center text-xs text-white/70">Tip: every overdue next step raises your wanted level.</p>
      </div>
    )
  }
  return (
    <>
      {moment.kind === 'passed' && <MoneyRain />}
      <div role="status" className="vice-banner pointer-events-none fixed inset-x-0 top-1/3 z-50 flex flex-col items-center gap-2 py-6">
        <p className={moment.kind === 'wasted' ? 'vice-wasted' : 'vice-passed'}>{moment.kind === 'wasted' ? 'Wasted' : 'Mission passed!'}</p>
        {moment.kind === 'passed' && <p className="vice-respect">Respect +</p>}
        <p className="text-sm font-semibold tracking-wide text-white uppercase">{moment.what}</p>
      </div>
    </>
  )
}

// Banknotes raining down, each at its own place, speed and spin, starting after a while.
function MoneyRain({ after = 0, count = 40 }: { after?: number; count?: number }) {
  const [notes] = useState(() =>
    Array.from({ length: count }, () => ({
      left: Math.random() * 100,
      delay: after + Math.random() * 2200,
      fall: 2600 + Math.random() * 2200,
      flutter: 500 + Math.random() * 700,
      spin: Math.round(Math.random() * 720 - 360),
      size: 0.75 + Math.random() * 0.6,
    })),
  )
  return (
    <div aria-hidden className="vice-rain pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {notes.map((n, i) => (
        <span
          key={i}
          className="vice-note"
          style={
            {
              left: `${n.left}%`,
              animationDelay: `${n.delay}ms`,
              animationDuration: `${n.fall}ms`,
              '--spin': `${n.spin}deg`,
              '--size': n.size,
            } as React.CSSProperties
          }
        >
          <span className="vice-note-flutter" style={{ animationDuration: `${n.flutter}ms` }}>
            <Banknote />
          </span>
        </span>
      ))}
    </div>
  )
}

// A banknote, drawn for Lucid.
function Banknote() {
  return (
    <svg viewBox="0 0 48 24" width="48" height="24">
      <rect width="48" height="24" rx="2" fill="#3f9b4a" />
      <rect x="2.5" y="2.5" width="43" height="19" rx="1.5" fill="none" stroke="#a7e3a0" strokeWidth="1" />
      <circle cx="24" cy="12" r="7" fill="#2f7a39" stroke="#a7e3a0" strokeWidth="1" />
      <text x="24" y="16.2" textAnchor="middle" fontSize="11" fontWeight="800" fill="#d9f7d4" fontFamily="sans-serif">
        $
      </text>
      <circle cx="8" cy="12" r="2.2" fill="#a7e3a0" />
      <circle cx="40" cy="12" r="2.2" fill="#a7e3a0" />
    </svg>
  )
}
