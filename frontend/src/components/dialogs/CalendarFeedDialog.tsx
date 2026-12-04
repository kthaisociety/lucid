import { useEffect, useState } from 'react'
import { fetchCalendarToken, newCalendarToken } from '../../api'
import { messageOf } from '../../format'
import FormDialog, { inputClass } from './FormDialog'

// Your calendar feed (docs/adr/0017): a private link your phone's calendar subscribes to, showing what the
// Calendar page shows your team, kept up to date.
export default function CalendarFeedDialog({ onClose }: { onClose: () => void }) {
  const [token, setToken] = useState<string | null | undefined>(undefined) // undefined: loading
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchCalendarToken()
      .then((r) => setToken(r.token))
      .catch((err: unknown) => setError(messageOf(err)))
  }, [])

  const make = async () => {
    setToken((await newCalendarToken()).token)
    setCopied(false)
  }
  const path = `/api/calendar/${token}.ics`
  const url = `${window.location.origin}${path}`

  return (
    <FormDialog
      title="Calendar on your phone"
      submitLabel={token ? 'Done' : 'Make my link'}
      onSubmit={token ? async () => onClose() : make}
      onClose={onClose}
      extra={
        token && (
          <button type="button" onClick={() => void make().catch((err: unknown) => setError(messageOf(err)))} className="text-xs font-semibold text-gray-500 hover:underline">
            New link
          </button>
        )
      }
    >
      <p className="font-normal">
        Subscribe to Lucid’s calendar from your phone: what the Calendar page shows your team, as all-day events, kept up to date.
      </p>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {token === undefined && !error && <p className="font-normal text-gray-500">Loading…</p>}
      {token && (
        <>
          <label className="block">
            Your link
            <span className="mt-1 flex gap-1.5">
              <input readOnly value={url} onFocus={(e) => e.target.select()} className={inputClass.replace('mt-1 ', '')} />
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}
                className="shrink-0 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </span>
          </label>
          <div className="space-y-1.5 font-normal">
            <p>
              <span className="font-semibold">iPhone:</span> open Lucid on your phone and{' '}
              <a href={`webcal://${window.location.host}${path}`} className="font-semibold text-indigo-700 hover:underline">
                subscribe here
              </a>
              , or go to Settings → Calendar → Accounts → Add Account → Other → Add Subscribed Calendar and paste the link.
            </p>
            <p>
              <span className="font-semibold">Google Calendar (Android):</span> on a computer, open calendar.google.com → Other calendars + → From URL, and
              paste the link. It shows on your phone too; Google refreshes it every few hours.
            </p>
            <p className="text-gray-500">
              Keep the link to yourself: anyone with it can see your team’s calendar. New link makes a new one and stops the old.
            </p>
          </div>
        </>
      )}
    </FormDialog>
  )
}
