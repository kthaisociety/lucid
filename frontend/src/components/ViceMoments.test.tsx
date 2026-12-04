import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { missionPassed, wasted } from '../vice'
import ViceMoments from './ViceMoments'

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.flavor
})

test('missions are passed and deals wasted on screen only in the Vice theme', () => {
  render(<ViceMoments />)
  act(() => missionPassed('Granit Consulting signed'))
  expect(screen.queryByRole('status')).toBeNull()

  document.documentElement.dataset.flavor = 'vice'
  act(() => missionPassed('Granit Consulting signed'))
  expect(screen.getByRole('status')).toHaveTextContent('Mission passed!Respect +Granit Consulting signed')
  act(() => wasted('Saltsjö Insurance canceled'))
  expect(screen.getByRole('status')).toHaveTextContent('WastedSaltsjö Insurance canceled')
})
