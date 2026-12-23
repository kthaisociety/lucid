import { useState } from 'react'
import { X } from 'lucide-react'
import {
  ORGANISATION_KINDS,
  OUTREACH_STATUSES,
  type Organisation,
  type OrganisationInput,
  type OrganisationKind,
  type OutreachContact,
  type OutreachStatus,
} from '../../data/outreach'
import FormDialog, { inputClass } from './FormDialog'

type Props = {
  organisation?: Organisation // editing this one; otherwise adding
  kind?: OrganisationKind // preselected when adding
  onSave: (input: OrganisationInput) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

const noContact: OutreachContact = { name: '', role: '', email: '', phone: '' }
const isBlank = (c: OutreachContact) => !c.name.trim() && !c.role.trim() && !c.email.trim() && !c.phone.trim()
const followers = (s: string) => (s.trim() === '' ? null : Number(s))

export default function OrganisationDialog({ organisation: org, kind: preselected, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(org?.name ?? '')
  const [kind, setKind] = useState<OrganisationKind>(org?.kind ?? preselected ?? 'media')
  const [partOf, setPartOf] = useState(org?.partOf ?? '')
  const [website, setWebsite] = useState(org?.website ?? '')
  const [status, setStatus] = useState<OutreachStatus>(org?.status ?? 'not_contacted')
  const [about, setAbout] = useState(org?.about ?? '')
  const [audience, setAudience] = useState(org?.audience ?? '')
  const [instagram, setInstagram] = useState(org?.instagramFollowers?.toString() ?? '')
  const [linkedin, setLinkedin] = useState(org?.linkedinFollowers?.toString() ?? '')
  const [why, setWhy] = useState(org?.why ?? '')
  const [notes, setNotes] = useState(org?.notes ?? '')
  const [contacts, setContacts] = useState<OutreachContact[]>(org?.contacts.length ? org.contacts : [noContact])
  const setContact = (i: number, field: keyof OutreachContact, value: string) =>
    setContacts((list) => list.map((c, j) => (j === i ? { ...c, [field]: value } : c)))

  return (
    <FormDialog
      title={org ? `Edit ${org.name}` : 'New organisation'}
      submitLabel={org ? 'Save' : 'Add organisation'}
      onSubmit={() =>
        onSave({
          name: name.trim(),
          kind,
          partOf,
          website: website.trim(),
          status,
          about,
          audience,
          instagramFollowers: followers(instagram),
          linkedinFollowers: followers(linkedin),
          why,
          notes,
          contacts: contacts.filter((c) => !isBlank(c)),
        })
      }
      onClose={onClose}
      onDelete={org ? onDelete : undefined}
      deleteWhat="organisation"
    >
      <label className="block">
        Name
        <input required data-autofocus value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value as OrganisationKind)} className={inputClass}>
            {ORGANISATION_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as OutreachStatus)} className={inputClass}>
            {OUTREACH_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        Part of
        <input
          value={partOf}
          onChange={(e) => setPartOf(e.target.value)}
          placeholder={kind === 'professor' ? 'School or department' : 'e.g. THS, a sektion'}
          className={inputClass}
        />
      </label>
      <label className="block">
        Website
        <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" className={inputClass} />
      </label>
      <label className="block">
        {kind === 'media' ? 'What they write about' : 'What they do'}
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
      </label>
      <label className="block">
        Audience
        <input value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          Instagram followers
          <input type="number" min={0} value={instagram} onChange={(e) => setInstagram(e.target.value)} className={inputClass} />
        </label>
        <label className="block">
          LinkedIn followers
          <input type="number" min={0} value={linkedin} onChange={(e) => setLinkedin(e.target.value)} className={inputClass} />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend>Contacts</legend>
        {contacts.map((c, i) => (
          <div key={i} role="group" aria-label={`Contact ${i + 1}`} className="relative grid grid-cols-2 gap-1.5 rounded-lg border border-gray-100 p-2 pr-7">
            <input aria-label="Name" placeholder="Name" value={c.name} onChange={(e) => setContact(i, 'name', e.target.value)} className={inputClass} />
            <input aria-label="Role" placeholder="Role" value={c.role} onChange={(e) => setContact(i, 'role', e.target.value)} className={inputClass} />
            <input aria-label="Email" type="email" placeholder="Email" value={c.email} onChange={(e) => setContact(i, 'email', e.target.value)} className={inputClass} />
            <input aria-label="Phone" type="tel" placeholder="Phone" value={c.phone} onChange={(e) => setContact(i, 'phone', e.target.value)} className={inputClass} />
            <button
              type="button"
              aria-label={`Remove contact ${i + 1}`}
              onClick={() => setContacts((list) => list.filter((_, j) => j !== i))}
              className="absolute top-2 right-1.5 rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X size={13} aria-hidden />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setContacts((list) => [...list, noContact])} className="text-[11px] font-semibold text-indigo-700 hover:underline">
          Add contact
        </button>
      </fieldset>

      <label className="block">
        Why work with them
        <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
      </label>
      <label className="block">
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${inputClass} resize-none`} />
      </label>
    </FormDialog>
  )
}
