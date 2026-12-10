import { expect, test } from 'vitest'
import { growthReportFor, isOverdue, linkedInNeighbours, occurrences, repeatLabel, tasksByDay, suggestedPostDates, type GrowthTask } from './growth'

const now = new Date('2026-11-25T12:00:00Z').getTime()
const task = (fields: Partial<GrowthTask>): GrowthTask => ({
  id: Math.random().toString(),
  title: 'Post',
  taskType: 'event_post',
  semester: 'HT 2026',
  assignee: { id: 'm-kim', name: 'Kim Ek', email: 'kim@example.com' },
  postDate: null,
  channels: [],
  status: 'backlog',
  notes: '',
  repeats: null,
  skippedDates: [],
  sourceDeal: null,
  statusChangedAt: '2026-11-24T10:00:00Z',
  createdAt: '2026-11-01T10:00:00Z',
  ...fields,
})

test('the growth report counts open, overdue, stale and posted tasks', () => {
  const overdue = task({ postDate: '2026-11-20', status: 'draft', channels: ['LinkedIn'] })
  const stale = task({ statusChangedAt: '2026-11-10T10:00:00Z', assignee: null })
  const report = growthReportFor(
    [
      overdue,
      stale,
      task({ status: 'posted', postDate: '2026-11-15', channels: ['LinkedIn', 'Instagram'] }),
      task({ status: 'posted', postDate: '2026-09-01', channels: ['Instagram'] }),
      task({ status: 'scheduled', postDate: '2026-12-01', channels: ['Instagram'] }),
      task({ status: 'canceled', postDate: '2026-11-01' }), // not overdue: canceled
    ],
    '2026-11-25',
    now,
  )
  expect(report).toMatchObject({ open: 3, overdue: 1, noMovement: 1, posted: 2 })
  expect(report.byChannel).toEqual([
    { label: 'LinkedIn', value: 1 },
    { label: 'Instagram', value: 3 },
  ])
  expect(report.byMember).toEqual([
    { label: 'Kim Ek', value: 2 },
    { label: 'Unassigned', value: 1 },
  ])
  expect(report.needsFollowUp).toEqual([overdue, stale])
})

test('posts go on their post date; canceled ones and undated tasks stay off the calendar', () => {
  const a = task({ id: 'a', postDate: '2026-12-01' })
  const b = task({ id: 'b', postDate: '2026-12-01', status: 'posted' })
  const days = tasksByDay([a, b, task({ id: 'c', postDate: '2026-12-01', status: 'canceled' }), task({ id: 'd' })], '2026-11-30', '2026-12-31')
  expect([...days.keys()]).toEqual(['2026-12-01'])
  expect(days.get('2026-12-01')).toEqual([a, b])
})

test('post dates are suggested around an event, only those still ahead', () => {
  expect(suggestedPostDates('2026-12-20', '2026-12-21', '2026-11-25')).toEqual([
    { label: 'Announcement', date: '2026-11-29' },
    { label: 'Reminder', date: '2026-12-13' },
    { label: 'Last call', date: '2026-12-18' },
    { label: 'Recap', date: '2026-12-23' },
  ])
  expect(suggestedPostDates('2026-12-01', null, '2026-11-25').map((s) => s.label)).toEqual(['Last call', 'Recap'])
})

test('a recurring task comes round every week, or on the same weekday each month, less the dates skipped', () => {
  const sundays = task({ postDate: '2026-12-06', repeats: 'weekly', skippedDates: ['2026-12-27'] })
  expect(repeatLabel('weekly', '2026-12-06')).toBe('Every Sunday')
  expect(occurrences(sundays, '2026-12-01', '2027-01-04')).toEqual(['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03'])
  expect(occurrences(sundays, '2026-12-14', '2026-12-26')).toEqual(['2026-12-20'])
  expect([...tasksByDay([sundays], '2026-12-21', '2027-01-04').keys()]).toEqual(['2027-01-03']) // the 27th is skipped

  const firstFriday = task({ postDate: '2027-01-01', repeats: 'monthly' })
  expect(repeatLabel('monthly', '2027-01-01')).toBe('First Friday of each month')
  expect(occurrences(firstFriday, '2026-12-01', '2027-04-30')).toEqual(['2027-01-01', '2027-02-05', '2027-03-05', '2027-04-02'])
  // A fifth Friday is the last: February 2027 has four.
  const lastFriday = task({ postDate: '2027-01-29', repeats: 'monthly' })
  expect(repeatLabel('monthly', '2027-01-29')).toBe('Last Friday of each month')
  expect(occurrences(lastFriday, '2027-01-01', '2027-04-30')).toEqual(['2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30'])

  // Never overdue, however long ago it started.
  expect(isOverdue(task({ postDate: '2026-01-04', repeats: 'weekly', status: 'scheduled' }), '2026-12-10')).toBe(false)
})

test('LinkedIn posts the day before, on or after a date are too close; other channels are not', () => {
  const monday = task({ id: 'mon', postDate: '2026-12-07', channels: ['LinkedIn'] })
  const tuesdayInsta = task({ id: 'tue', postDate: '2026-12-08', channels: ['Instagram'] })
  const wednesday = task({ id: 'wed', postDate: '2026-12-09', channels: ['LinkedIn', 'Instagram'] })
  const all = [monday, tuesdayInsta, wednesday]
  expect(linkedInNeighbours(all, '2026-12-08')).toEqual([
    { date: '2026-12-07', task: monday },
    { date: '2026-12-09', task: wednesday },
  ])
  expect(linkedInNeighbours(all, '2026-12-09', 'wed')).toEqual([]) // a day's gap to Monday
  expect(linkedInNeighbours(all, '2026-12-05')).toEqual([])
})
