// The growth team's board (docs/adr/0012): its tasks, shaped as the API returns them
// (internal/deals/growth.go).
import type { Person } from './deals'
import { addDays } from './views'

export type GrowthStatus = 'backlog' | 'draft' | 'quality_check' | 'scheduled' | 'posted' | 'canceled'

export const GROWTH_STATUSES: { id: GrowthStatus; label: string; color: string }[] = [
  { id: 'backlog', label: 'Backlog', color: 'bg-slate-400' },
  { id: 'draft', label: 'Draft', color: 'bg-sky-500' },
  { id: 'quality_check', label: 'Quality check', color: 'bg-amber-500' },
  { id: 'scheduled', label: 'Scheduled', color: 'bg-violet-500' },
  { id: 'posted', label: 'Posted', color: 'bg-emerald-500' },
  { id: 'canceled', label: 'Canceled', color: 'bg-rose-400' },
]

export type GrowthTaskType = 'event_post' | 'partnership_post' | 'job_post' | 'content' | 'project' | 'other_project'

export const GROWTH_TASK_TYPES: { id: GrowthTaskType; label: string }[] = [
  { id: 'event_post', label: 'Event post' },
  { id: 'partnership_post', label: 'Partnership post' },
  { id: 'job_post', label: 'Job post' },
  { id: 'content', label: 'Content' },
  { id: 'project', label: 'Project announcement' },
  { id: 'other_project', label: 'Other project' },
]

// Other projects aren't posts (an internal workshop or event, an automation): their date is an estimated
// deadline, and they have no channels (docs/adr/0016).
export const isPost = (t: { taskType: GrowthTaskType }) => t.taskType !== 'other_project'
export const dateLabel = (type: GrowthTaskType) => (type === 'other_project' ? 'Estimated deadline' : 'Post date')

export const CHANNELS = ['LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'Newsletter', 'Website'] as const
export type Channel = (typeof CHANNELS)[number]

export type GrowthTask = {
  id: string
  title: string
  taskType: GrowthTaskType
  semester: string // as a deal's, e.g. "HT 2026"
  assignee: Person | null
  postDate: string | null
  channels: Channel[]
  status: GrowthStatus
  notes: string
  repeats: Repeats | null // a recurring task, from its post date (docs/adr/0018)
  skippedDates: string[] // the dates a recurring task skips
  sourceDeal: { id: string; company: string } | null // the business deal that made it (docs/adr/0013)
  statusChangedAt: string
  createdAt: string
}

// What a new task or an edit sends; the API rejects any other field.
export type GrowthTaskInput = Partial<
  Pick<GrowthTask, 'title' | 'taskType' | 'semester' | 'postDate' | 'channels' | 'status' | 'notes' | 'repeats' | 'skippedDates'> & {
    assigneeId: string | null
  }
>

export const typeLabel = (type: GrowthTaskType) => GROWTH_TASK_TYPES.find((t) => t.id === type)?.label ?? type

// Open tasks past their post date are overdue, as in the weekly reminder. A recurring task never is: its
// dates come round while it stays put (docs/adr/0018).
export const isOverdue = (task: GrowthTask, today: string) =>
  !task.repeats && task.postDate !== null && task.postDate < today && task.status !== 'posted' && task.status !== 'canceled'

const DAY = 24 * 60 * 60 * 1000
// A task with the same status this long has no movement, as in the weekly reminder.
const STALE_DAYS = 7

const isOpenTask = (t: GrowthTask) => t.status !== 'posted' && t.status !== 'canceled'
export const hasNoMovement = (t: GrowthTask, now = Date.now()) =>
  !t.repeats && isOpenTask(t) && now - new Date(t.statusChangedAt).getTime() >= STALE_DAYS * DAY

export type GrowthReport = {
  open: number
  overdue: number
  noMovement: number
  posted: number
  byStatus: { label: string; value: number }[]
  byChannel: { label: string; value: number }[] // posted or scheduled
  byMember: { label: string; value: number }[] // open tasks
  needsFollowUp: GrowthTask[] // open, and overdue or without movement
}

// The growth team's report on a semester's tasks (docs/adr/0012), as the deal log's is on its deals.
export function growthReportFor(tasks: GrowthTask[], today: string, now = Date.now()): GrowthReport {
  const open = tasks.filter(isOpenTask)
  const count = (labels: string[], of: (label: string) => number) =>
    labels.map((label) => ({ label, value: of(label) })).filter((b) => b.value > 0)
  const out = tasks.filter((t) => t.status === 'posted' || t.status === 'scheduled')
  const assignees = [...new Set(open.map((t) => t.assignee?.name ?? 'Unassigned'))].sort()
  return {
    open: open.length,
    overdue: open.filter((t) => isOverdue(t, today)).length,
    noMovement: open.filter((t) => hasNoMovement(t, now)).length,
    posted: tasks.filter((t) => t.status === 'posted').length,
    byStatus: GROWTH_STATUSES.map((s) => ({ label: s.label, value: tasks.filter((t) => t.status === s.id).length })),
    byChannel: count([...CHANNELS], (c) => out.filter((t) => t.channels.includes(c as Channel)).length),
    byMember: count(assignees, (name) => open.filter((t) => (t.assignee?.name ?? 'Unassigned') === name).length),
    needsFollowUp: open.filter((t) => isOverdue(t, today) || hasNoMovement(t, now)),
  }
}

// How a recurring task repeats from its post date (docs/adr/0018): every week, or on the same weekday of every
// month, where a fifth one (the 29th to the 31st) means the last. As the calendar feed's rule.
export type Repeats = 'weekly' | 'monthly'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay()
const nthOf = (iso: string) => Math.ceil(Number(iso.slice(8)) / 7) // 1 to 5, 5 being the last

export function repeatLabel(repeats: Repeats, start: string | null): string {
  if (!start) return repeats === 'weekly' ? 'Every week' : 'Every month, on the same weekday'
  const day = WEEKDAYS[weekdayOf(start)]
  return repeats === 'weekly' ? `Every ${day}` : `${['First', 'Second', 'Third', 'Fourth', 'Last'][nthOf(start) - 1]} ${day} of each month`
}

// The dates from `from` to `to` (inclusive) a task falls on: its post date, or each time a recurring task comes
// round, skipped dates included.
export function occurrences(task: Pick<GrowthTask, 'postDate' | 'repeats'>, from: string, to: string): string[] {
  const start = task.postDate
  if (!start || start > to) return []
  if (!task.repeats) return start >= from ? [start] : []
  const dates: string[] = []
  if (task.repeats === 'weekly') {
    const weeksIn = Math.max(0, Math.ceil((Date.parse(from) - Date.parse(start)) / (7 * DAY)))
    for (let d = addDays(start, 7 * weeksIn); d <= to; d = addDays(d, 7)) dates.push(d)
    return dates
  }
  const weekday = weekdayOf(start)
  const nth = nthOf(start)
  for (let month = `${(start > from ? start : from).slice(0, 7)}-01`; month <= to; month = `${addDays(month, 32).slice(0, 7)}-01`) {
    const first = addDays(month, (weekday - weekdayOf(month) + 7) % 7)
    const fifth = addDays(first, 28)
    const d = nth < 5 ? addDays(first, 7 * (nth - 1)) : fifth.startsWith(month.slice(0, 7)) ? fifth : addDays(first, 21)
    if (d >= start && d >= from && d <= to) dates.push(d)
  }
  return dates
}

// Tasks on the calendar from `from` to `to` by their dates, canceled ones and skipped dates left out (docs/adr/0014,
// 0018): posts, and other projects' deadlines.
export function tasksByDay(tasks: GrowthTask[], from: string, to: string): Map<string, GrowthTask[]> {
  const days = new Map<string, GrowthTask[]>()
  for (const t of tasks) {
    if (t.status === 'canceled') continue
    for (const d of occurrences(t, from, to)) {
      if (!t.skippedDates.includes(d)) days.set(d, [...(days.get(d) ?? []), t])
    }
  }
  return days
}

export const onLinkedIn = (t: GrowthTask) => isPost(t) && t.channels.includes('LinkedIn')

// LinkedIn posts want a day between them (docs/adr/0018): the other LinkedIn posts the day before, on or after
// a date. A warning, never a block.
export function linkedInNeighbours(tasks: GrowthTask[], date: string, exceptId?: string): { date: string; task: GrowthTask }[] {
  const days = tasksByDay(tasks.filter((t) => t.id !== exceptId && onLinkedIn(t)), addDays(date, -1), addDays(date, 1))
  return [...days].sort(([a], [b]) => a.localeCompare(b)).flatMap(([day, ts]) => ts.map((task) => ({ date: day, task })))
}

// Post dates to suggest for an event (docs/adr/0014): the announcement three weeks before, a reminder one
// week before, a last call two days before, and the recap two days after it ends. Only dates still ahead.
// shortcut: registration close isn't recorded on deals, so the reminder stands in for it; add it when deals have one.
export function suggestedPostDates(startDate: string, endDate: string | null, today: string): { label: string; date: string }[] {
  const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
  return [
    { label: 'Announcement', date: shift(startDate, -21) },
    { label: 'Reminder', date: shift(startDate, -7) },
    { label: 'Last call', date: shift(startDate, -2) },
    { label: 'Recap', date: shift(endDate ?? startDate, 2) },
  ].filter((s) => s.date >= today)
}
