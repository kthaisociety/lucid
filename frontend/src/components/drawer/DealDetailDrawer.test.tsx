import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fixtureCompanies, fixtureDeals, fixtureMembers } from '../../test/fixtures'
import DealDetailDrawer from './DealDetailDrawer'

afterEach(cleanup)

const deal = fixtureDeals.find((d) => d.id === 'fjallbacka')!

function open(onAddNote: (text: string) => Promise<void>) {
  const onChange = vi.fn()
  render(
    <DealDetailDrawer
      deal={deal}
      otherDeals={[]}
      companies={fixtureCompanies}
      companyContacts={[]}
      members={fixtureMembers}
      meId={undefined}
      onClose={() => {}}
      onChange={onChange}
      onAddNote={onAddNote}
      onSelect={() => {}}
    />,
  )
  return onChange
}

test('Done puts the next step in the timeline as a note, then clears it', async () => {
  const onAddNote = vi.fn(async () => {})
  const onChange = open(onAddNote)

  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith({ nextStep: '', nextStepDue: null }))
  expect(onAddNote).toHaveBeenCalledWith('Done: Send the one-pager: dinner or hackathon sponsorship')
})

test('Done keeps the next step when the note fails', async () => {
  const onChange = open(async () => {
    throw new Error('offline')
  })

  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't mark it done: offline")
  expect(onChange).not.toHaveBeenCalled()
})
