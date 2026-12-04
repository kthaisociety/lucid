// The Vice theme's game touches (src/theme.ts), shown only while Vice is on: "Mission passed!" when work
// lands, "Wasted" when it's canceled, and a loading screen when Vice is found.
export const VICE_MOMENT = 'lucid:vice-moment'
export type ViceMoment = { kind: 'passed' | 'wasted' | 'loading'; what: string }

const show = (moment: ViceMoment) => {
  if (document.documentElement.dataset.flavor === 'vice') window.dispatchEvent(new CustomEvent(VICE_MOMENT, { detail: moment }))
}
export const missionPassed = (what: string) => show({ kind: 'passed', what })
export const wasted = (what: string) => show({ kind: 'wasted', what })
export const viceLoading = () => show({ kind: 'loading', what: '' })
