// The Vice theme's game touches (src/theme.ts): a "mission passed" when work lands, only while Vice is on.
export const MISSION_PASSED = 'lucid:mission-passed'

export function missionPassed(what: string) {
  if (document.documentElement.dataset.flavor === 'vice') window.dispatchEvent(new CustomEvent(MISSION_PASSED, { detail: what }))
}
