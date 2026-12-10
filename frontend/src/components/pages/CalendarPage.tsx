import { useState, type DragEvent } from 'react'
import { AlertTriangle, CalendarPlus, ChevronLeft, ChevronRight, Repeat } from 'lucide-react'
import { updateGrowthTask } from '../../api'
import { today, type Deal, type Team } from '../../data/deals'
import { isPost, onLinkedIn, repeatLabel, tasksByDay, type GrowthTask } from '../../data/growth'
import { addDays, entriesByDay, type CalendarKind } from '../../data/views'
import { chip } from '../chip'
import CalendarFeedDialog from '../dialogs/CalendarFeedDialog'
import { formatDate, messageOf } from '../../format'
import { PageTitle } from './common'
import { TASK_DRAG_TYPE } from './GrowthPage'

type Props = {
  deals: Deal[] // every semester's
  tasks: GrowthTask[] // the growth board's, every semester's
  onTasks: (change: (tasks: GrowthTask[]) => GrowthTask[]) => void // a task dragged to another day (docs/adr/0018)
  // The workspace's own entries show: the deal log's, or the growth team's posts, with confirmed events to plan
  // around; "Both teams" shows both (docs/adr/0014, 0016).
  workspace: Team
  meId?: string
  onSelect: (id: string) => void
  onSelectTask: (id: string) => void
}

const postStyle = 'border-violet-200 bg-violet-50 text-violet-700'
const deadlineStyle = 'border-slate-200 bg-slate-50 text-slate-700'
// Events Growth plans its posts around: agreed or past, not still being discussed (docs/adr/0016).
const confirmed = (d: Deal) => d.status === 'agreement' || d.status === 'signed' || d.status === 'finished'

const kinds: { kind: CalendarKind; label: string; style: string }[] = [
  { kind: 'event', label: 'Event', style: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  { kind: 'next-step', label: 'Next step due', style: 'border-amber-200 bg-amber-50 text-amber-800' },
  { kind: 'invoice', label: 'Invoice due', style: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
]
const styleOf = (kind: CalendarKind) => kinds.find((k) => k.kind === kind)!.style

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function CalendarPage({ deals, tasks, onTasks, workspace, meId, onSelect, onSelectTask }: Props) {
  const todayDate = today()
  const [month, setMonth] = useState(todayDate.slice(0, 7)) // YYYY-MM
  const [onMe, setOnMe] = useState(false)
  const [both, setBoth] = useState(false)
  const [subscribing, setSubscribing] = useState(false)
  const [overDay, setOverDay] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const showDeals = workspace === 'business' || both
  const showPosts = workspace === 'growth' || both
  const shownKinds = showDeals ? kinds : kinds.filter((k) => k.kind === 'event')

  const shown = !showDeals
    ? deals.filter(confirmed)
    : onMe
      ? deals.filter((d) => d.owner?.id === meId || d.support.some((p) => p.id === meId))
      : deals
  const days = entriesByDay(shown)

  const first = `${month}-01`
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday first
  const nextMonth = addDays(first, 32).slice(0, 7)
  const prevMonth = addDays(first, -1).slice(0, 7)
  const daysInMonth = Number(addDays(`${nextMonth}-01`, -1).slice(8))
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => addDays(first, i - offset))
  // From the day before the first cell, whose LinkedIn post the first day is checked against.
  const dayTasks = tasksByDay(!showPosts ? [] : onMe ? tasks.filter((t) => t.assignee?.id === meId) : tasks, addDays(cells[0], -1), cells[cells.length - 1])
  const linkedInOn = (day: string) => (dayTasks.get(day) ?? []).some(onLinkedIn)

  // A task dragged to another day moves there at once; if the save fails it goes back, with the reason.
  const put = (task: GrowthTask) => onTasks((ts) => ts.map((t) => (t.id === task.id ? task : t)))
  const moveTask = (id: string, day: string) => {
    const task = tasks.find((t) => t.id === id)
    if (!task || task.postDate === day) return
    setError(null)
    put({ ...task, postDate: day })
    updateGrowthTask(task.id, { postDate: day })
      .then(put)
      .catch((err: unknown) => {
        put(task)
        setError(`Couldn't move ${task.title}: ${messageOf(err)}`)
      })
  }
  const carries = (e: DragEvent) => e.dataTransfer.types.includes(TASK_DRAG_TYPE)
  const title = new Date(`${first}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

  return (
    <div className="min-h-0 flex-1 overflow-auto px-4 pt-4 pb-6 md:px-6">
      <PageTitle
        title="Calendar"
        subtitle={
          both
            ? 'Both teams: events, next steps and invoices due, and the growth team’s posts.'
            : workspace === 'growth'
              ? 'The growth team’s posts by post date, other projects’ deadlines, and confirmed events. Two posts on one day, and LinkedIn posts on days running, are flagged. Drag a post to another day to move it.'
              : 'Events, next steps and invoices due, for every semester.'
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <button type="button" aria-label="Previous month" onClick={() => setMonth(prevMonth)} className={chip(false)}>
          <ChevronLeft size={14} aria-hidden />
        </button>
        <h3 className="min-w-36 text-center text-sm font-semibold text-gray-900" aria-live="polite">
          {title}
        </h3>
        <button type="button" aria-label="Next month" onClick={() => setMonth(nextMonth)} className={chip(false)}>
          <ChevronRight size={14} aria-hidden />
        </button>
        <button type="button" onClick={() => setMonth(todayDate.slice(0, 7))} className={chip(false)}>
          Today
        </button>
        <span className="mx-1.5 h-4 w-px bg-gray-200" />
        {meId && (
          <button type="button" aria-pressed={onMe} onClick={() => setOnMe((on) => !on)} className={chip(onMe)}>
            On me
          </button>
        )}
        <button type="button" aria-pressed={both} onClick={() => setBoth((on) => !on)} className={chip(both)}>
          Both teams
        </button>
        <button type="button" onClick={() => setSubscribing(true)} className={chip(false)}>
          <CalendarPlus size={13} aria-hidden /> On your phone
        </button>
        <span className="ml-auto flex flex-wrap gap-2">
          {shownKinds.map((k) => (
            <span key={k.kind} className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${k.style}`}>
              {k.label}
            </span>
          ))}
          {showPosts && <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${postStyle}`}>Post</span>}
          {showPosts && <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${deadlineStyle}`}>Deadline</span>}
        </span>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="overflow-x-auto">
        <div aria-label={title} className="grid min-w-[640px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-gray-200 bg-gray-200">
          {weekdays.map((d) => (
            <div key={d} aria-hidden className="bg-gray-50 px-2 py-1.5 text-[11px] font-semibold text-gray-500">
              {d}
            </div>
          ))}
          {cells.map((day) => {
            const entries = (days.get(day) ?? []).filter((e) => shownKinds.some((k) => k.kind === e.kind))
            const dayPosts = (dayTasks.get(day) ?? []).filter(isPost)
            const inMonth = day.startsWith(month)
            return (
              <section
                key={day}
                aria-label={formatDate(day)}
                onDragOver={(e) => {
                  if (!carries(e)) return
                  e.preventDefault()
                  setOverDay(day)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverDay(null)
                }}
                onDrop={(e) => {
                  setOverDay(null)
                  if (!carries(e)) return
                  e.preventDefault()
                  moveTask(e.dataTransfer.getData(TASK_DRAG_TYPE), day)
                }}
                className={`min-h-24 p-1.5 ${overDay === day ? 'bg-indigo-50 ring-2 ring-indigo-200 ring-inset' : 'bg-surface'} ${inMonth ? '' : 'opacity-50'}`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                  <p className={`text-[11px] font-semibold ${day === todayDate ? 'inline-block rounded-full bg-indigo-600 px-1.5 text-white' : 'text-gray-500'}`}>
                    {Number(day.slice(8))}
                  </p>
                  {/* Two posts on one day: a warning to sort out, never a block (docs/adr/0014). */}
                  {dayPosts.length > 1 && (
                    <span role="note" title={`${dayPosts.length} posts on one day`} className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                      <AlertTriangle size={11} aria-hidden /> {dayPosts.length} posts
                    </span>
                  )}
                  {/* LinkedIn posts want a day between them (docs/adr/0018). */}
                  {linkedInOn(day) && linkedInOn(addDays(day, -1)) && (
                    <span role="note" title="A LinkedIn post the day before too: the team aims for a day between them" className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                      <AlertTriangle size={11} aria-hidden /> LinkedIn
                    </span>
                  )}
                </div>
                <ul className="space-y-1">
                  {entries.map(({ deal, kind }) => (
                    <li key={`${deal.id}-${kind}`}>
                      <button
                        type="button"
                        onClick={() => onSelect(deal.id)}
                        title={`${deal.company}: ${kinds.find((k) => k.kind === kind)!.label}${kind === 'next-step' && deal.nextStep ? ` (${deal.nextStep})` : ''}`}
                        className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium ${styleOf(kind)}`}
                      >
                        {deal.company}
                      </button>
                    </li>
                  ))}
                  {(dayTasks.get(day) ?? []).map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        // A recurring task's dates are its rule's: it's skipped or changed on its card instead.
                        draggable={!task.repeats}
                        onDragStart={(e) => {
                          e.dataTransfer.setData(TASK_DRAG_TYPE, task.id)
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        title={
                          (isPost(task)
                            ? `${task.title}: post${task.channels.length ? ` on ${task.channels.join(', ')}` : ''}`
                            : `${task.title}: estimated deadline`) + (task.repeats ? ` (${repeatLabel(task.repeats, task.postDate)})` : '')
                        }
                        className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium ${task.repeats ? '' : 'cursor-grab'} ${isPost(task) ? postStyle : deadlineStyle}`}
                      >
                        {task.repeats && <Repeat size={10} aria-hidden className="mr-0.5 inline" />}
                        {task.title}
                        {task.channels.length > 0 && <span className="font-normal opacity-75"> · {task.channels.join(', ')}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
      {subscribing && <CalendarFeedDialog onClose={() => setSubscribing(false)} />}
    </div>
  )
}
