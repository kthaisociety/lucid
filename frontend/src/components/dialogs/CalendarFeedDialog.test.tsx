import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import CalendarFeedDialog from './CalendarFeedDialog'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('you make your link, copy it, and can replace it', async () => {
  const tokens = ['first-token', 'second-token']
  let token: string | null = null
  const fetch = vi.fn(async (_path: string, init?: RequestInit) => {
    if (init?.method === 'POST') token = tokens.shift()!
    return Response.json({ token })
  })
  vi.stubGlobal('fetch', fetch)
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const onClose = vi.fn()
  render(<CalendarFeedDialog onClose={onClose} />)

  fireEvent.click(await screen.findByRole('button', { name: 'Make my link' }))
  const link = await screen.findByLabelText('Your link')
  expect(link).toHaveValue(`${window.location.origin}/api/calendar/first-token.ics`)
  expect(screen.getByRole('link', { name: 'subscribe here' })).toHaveAttribute('href', `webcal://${window.location.host}/api/calendar/first-token.ics`)

  fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/api/calendar/first-token.ics`)

  fireEvent.click(screen.getByRole('button', { name: 'New link' }))
  await vi.waitFor(() => expect(screen.getByLabelText('Your link')).toHaveValue(`${window.location.origin}/api/calendar/second-token.ics`))
  expect(fetch.mock.calls.map(([path, init]) => `${init?.method ?? 'GET'} ${path}`)).toEqual(['GET /api/me/calendar', 'POST /api/me/calendar', 'POST /api/me/calendar'])

  // Making the link keeps the dialog open; it still closes, and Done is no longer stuck on Saving….
  expect(screen.getByRole('button', { name: 'Done' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalled()
})
