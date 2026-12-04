import { useEffect, useState } from 'react'
import sky from '../assets/vice-sky.svg'
import { VICE_MOMENT, type ViceMoment } from '../vice'

const lasts = { passed: 3500, wasted: 3000, loading: 2600 }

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
      <div role="status" onClick={() => setMoment(null)} className="vice-loading fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-6">
        <img src={sky} alt="" className="vice-scene w-72 max-w-full" />
        <p className="vice-neon">Lucia</p>
        <div className="h-1.5 w-64 overflow-hidden rounded-full bg-white/15">
          <div className="vice-loading-bar h-full rounded-full" />
        </div>
        <p className="max-w-xs text-center text-xs text-white/70">Tip: every overdue next step raises your wanted level.</p>
      </div>
    )
  }
  return (
    <div role="status" className="vice-banner pointer-events-none fixed inset-x-0 top-1/3 z-50 flex flex-col items-center gap-2 py-6">
      <p className={moment.kind === 'wasted' ? 'vice-wasted' : 'vice-passed'}>{moment.kind === 'wasted' ? 'Wasted' : 'Mission passed!'}</p>
      <p className="text-sm font-semibold tracking-wide text-white uppercase">{moment.what}</p>
    </div>
  )
}
