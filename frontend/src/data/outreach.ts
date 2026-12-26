// Growth's outreach (docs/adr/0021): the organisations the growth team reaches out to.
import type { Person } from './deals'

export type OrganisationKind = 'media' | 'student_association' | 'high_school' | 'professor'
export const ORGANISATION_KINDS: { id: OrganisationKind; label: string; plural: string }[] = [
  { id: 'media', label: 'Media', plural: 'Media' },
  { id: 'student_association', label: 'Student association', plural: 'Student associations' },
  { id: 'high_school', label: 'High school', plural: 'High schools' },
  { id: 'professor', label: 'Professor', plural: 'Professors' },
]

// Email moves Not contacted on to Contacted or Replied; the rest are set by hand.
export type OutreachStatus = 'not_contacted' | 'contacted' | 'replied' | 'yes' | 'no' | 'not_relevant'
export const OUTREACH_STATUSES: { id: OutreachStatus; label: string }[] = [
  { id: 'not_contacted', label: 'Not contacted' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'replied', label: 'Replied' },
  { id: 'yes', label: 'Said yes' },
  { id: 'no', label: 'Said no' },
  { id: 'not_relevant', label: 'Not relevant' },
]

export type OutreachContact = { name: string; role: string; email: string; phone: string }

export type Organisation = {
  id: string
  name: string
  kind: OrganisationKind
  partOf: string
  website: string
  about: string
  audience: string
  instagramFollowers: number | null
  linkedinFollowers: number | null
  status: OutreachStatus
  why: string
  notes: string
  contacts: OutreachContact[]
  // The latest email or meeting with one of its contacts, from Gmail sync or Fathom.
  lastTouch: { at: string; kind: 'sent' | 'received' | 'meeting'; by: Person | null } | null
}

export type OrganisationInput = Partial<Omit<Organisation, 'id' | 'lastTouch'>>

export const kindLabel = (kind: OrganisationKind) => ORGANISATION_KINDS.find((k) => k.id === kind)?.label ?? kind

// Who the last touch was between: "Elsa emailed them", "They emailed Elsa", "Elsa met them".
export function lastTouchLabel(touch: NonNullable<Organisation['lastTouch']>): string {
  const who = touch.by?.name.split(' ')[0]
  if (touch.kind === 'received') return `They emailed ${who ?? 'us'}`
  return `${who ?? 'We'} ${touch.kind === 'sent' ? 'emailed' : 'met'} them`
}

export function matchesOrganisation(org: Organisation, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [org.name, org.partOf, org.about, org.audience, org.why, org.notes, ...org.contacts.flatMap((c) => [c.name, c.role, c.email])].some(
    (text) => text.toLowerCase().includes(q),
  )
}
