import { useEffect, useState } from 'react'
import { MISSION_PASSED } from '../vice'

// "MISSION PASSED" across the screen for a few seconds when a deal is signed or a post goes out, in Vice.
export default function MissionPassed() {
  const [what, setWhat] = useState<string | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const show = (e: Event) => {
      setWhat((e as CustomEvent<string>).detail)
      clearTimeout(timer)
      timer = setTimeout(() => setWhat(null), 3500)
    }
    window.addEventListener(MISSION_PASSED, show)
    return () => {
      window.removeEventListener(MISSION_PASSED, show)
      clearTimeout(timer)
    }
  }, [])
  if (!what) return null
  return (
    <div role="status" className="mission-passed pointer-events-none fixed inset-x-0 top-1/3 z-50 flex flex-col items-center gap-2 py-6">
      <p className="mission-passed-title">Mission passed!</p>
      <p className="text-sm font-semibold tracking-wide text-white uppercase">{what}</p>
    </div>
  )
}
