import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Organisation } from '../../data/outreach'
import OutreachPage from './OutreachPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const org = (fields: Partial<Organisation>): Organisation => ({
  id: 'o-1',
  name: 'Campusbladet',
  kind: 'media',
  partOf: '',
  website: '',
  about: '',
  audience: '',
  instagramFollowers: 4200,
  linkedinFollowers: null,
  status: 'not_contacted',
  why: '',
  notes: '',
  contacts: [{ name: 'Hanna Ström', role: 'Editor', email: 'hanna@example.com', phone: '' }],
  lastTouch: null,
  ...fields,
})

// The server: it lists these, and answers a save with what was sent.
function stubServer(orgs: Organisation[]) {
  const sent: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (method === 'GET') return Response.json(orgs)
      const body = JSON.parse(String(init?.body))
      sent.push({ method, path, body })
      const before = orgs.find((o) => path.endsWith(o.id))
      return Response.json(org({ ...before, id: before?.id ?? 'o-new', ...body }), { status: before ? 200 : 201 })
    }),
  )
  return sent
}

test('lists organisations with who reached out last, by type', async () => {
  stubServer([
    org({ lastTouch: { at: new Date().toISOString(), kind: 'sent', by: { id: 'm-1', name: 'Elsa Nyberg', email: 'elsa@example.com' } } }),
    org({ id: 'o-2', name: 'Prof. Anders Holm', kind: 'professor', partOf: 'School of Computer Science', contacts: [], instagramFollowers: null }),
  ])
  render(<OutreachPage query="" />)

  const row = (await screen.findByText('Campusbladet')).closest('tr')!
  expect(within(row).getByText('Elsa emailed them')).toBeInTheDocument()
  expect(within(row).getByText('Today')).toBeInTheDocument()
  expect(within(row).getByText('IG 4.2K')).toBeInTheDocument()
  expect(within(row).getByRole('link', { name: 'Hanna Ström' })).toHaveAttribute('href', 'mailto:hanna@example.com')

  fireEvent.click(screen.getByRole('button', { name: 'Professors (1)' }))
  expect(screen.queryByText('Campusbladet')).not.toBeInTheDocument()
  expect(screen.getByText('School of Computer Science')).toBeInTheDocument()
})

test('the search finds organisations by their contacts too', async () => {
  stubServer([org({}), org({ id: 'o-2', name: 'Tech i Norden', contacts: [] })])
  render(<OutreachPage query="hanna" />)

  expect(await screen.findByText('Campusbladet')).toBeInTheDocument()
  expect(screen.queryByText('Tech i Norden')).not.toBeInTheDocument()
})

test('a status is changed right in the list', async () => {
  const sent = stubServer([org({})])
  render(<OutreachPage query="" />)

  fireEvent.change(await screen.findByRole('combobox', { name: 'Status of Campusbladet' }), { target: { value: 'yes' } })

  await waitFor(() => expect(sent).toEqual([{ method: 'PATCH', path: '/api/growth/organisations/o-1', body: { status: 'yes' } }]))
  expect(screen.getByRole('combobox', { name: 'Status of Campusbladet' })).toHaveValue('yes')
})

test('a new organisation is added with its contacts, leaving out empty ones', async () => {
  const sent = stubServer([])
  render(<OutreachPage query="" />)
  await screen.findByText('No organisations yet')

  fireEvent.click(screen.getByRole('button', { name: 'Professors (0)' }))
  fireEvent.click(screen.getByRole('button', { name: 'New organisation' }))
  const dialog = within(screen.getByRole('dialog', { name: 'New organisation' }))
  fireEvent.change(dialog.getAllByRole('textbox', { name: 'Name' })[0], { target: { value: 'Prof. Anders Holm' } })
  const first = within(dialog.getByRole('group', { name: 'Contact 1' }))
  fireEvent.change(first.getByRole('textbox', { name: 'Email' }), { target: { value: 'anders@example.com' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Add contact' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Add organisation' }))

  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0].body).toMatchObject({
    name: 'Prof. Anders Holm',
    kind: 'professor',
    instagramFollowers: null,
    contacts: [{ name: '', role: '', email: 'anders@example.com', phone: '' }],
  })
  expect(await screen.findByText('Prof. Anders Holm')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
