import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { missionPassed } from '../vice'
import MissionPassed from './MissionPassed'

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.flavor
})

test('a mission is passed on screen only in the Vice theme', () => {
  render(<MissionPassed />)
  act(() => missionPassed('Granit Consulting signed'))
  expect(screen.queryByRole('status')).toBeNull()

  document.documentElement.dataset.flavor = 'vice'
  act(() => missionPassed('Granit Consulting signed'))
  expect(screen.getByRole('status')).toHaveTextContent('Mission passed!Granit Consulting signed')
})
