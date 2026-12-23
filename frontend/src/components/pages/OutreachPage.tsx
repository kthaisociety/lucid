import { useEffect, useState } from 'react'
import { createOrganisation, deleteOrganisation, fetchOrganisations, updateOrganisation } from '../../api'
import {
  ORGANISATION_KINDS,
  OUTREACH_STATUSES,
  kindLabel,
  lastTouchLabel,
  matchesOrganisation,
  type Organisation,
  type OrganisationKind,
  type OutreachStatus,
} from '../../data/outreach'
import { messageOf } from '../../format'
import OrganisationDialog from '../dialogs/OrganisationDialog'
import { AddButton, EditButton, PageTitle, TouchedAgo, cell, headCell, table } from './common'

const compact = new Intl.NumberFormat('en', { notation: 'compact' })
const byName = (a: Organisation, b: Organisation) => a.name.localeCompare(b.name, 'sv')

// Growth's outreach (docs/adr/0021): every organisation the growth team reaches out to, with who reached
// out last. The page loads its own list: nothing else in the app shows it.
export default function OutreachPage({ query }: { query: string }) {
  const [orgs, setOrgs] = useState<Organisation[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<OrganisationKind | null>(null)
  const [editing, setEditing] = useState<{ org?: Organisation } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchOrganisations(controller.signal)
      .then(setOrgs)
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(`Couldn't load outreach: ${messageOf(err)}`)
      })
    return () => controller.abort()
  }, [])

  const put = (saved: Organisation) => setOrgs((list) => [...(list ?? []).filter((o) => o.id !== saved.id), saved].sort(byName))
  const setStatus = async (org: Organisation, status: OutreachStatus) => {
    setError(null)
    put({ ...org, status })
    try {
      put(await updateOrganisation(org.id, { status }))
    } catch (err) {
      put(org)
      setError(`Couldn't save ${org.name}'s status: ${messageOf(err)}`)
    }
  }

  const all = orgs ?? []
  const rows = all.filter((o) => (!kind || o.kind === kind) && matchesOrganisation(o, query))
  const close = () => setEditing(null)

  return (
    <div className="min-h-0 flex-1 overflow-auto px-6 pt-4 pb-6">
      <div className="flex items-start justify-between gap-3">
        <PageTitle title="Outreach" subtitle="The media, student associations, high schools and professors growth reaches out to." />
        <AddButton label="New organisation" onClick={() => setEditing({})} disabled={orgs === null} />
      </div>

      <div role="group" aria-label="Type" className="mb-3 flex flex-wrap gap-1.5">
        {[{ id: null, plural: 'All' }, ...ORGANISATION_KINDS].map((k) => (
          <button
            key={k.id ?? 'all'}
            type="button"
            aria-pressed={kind === k.id}
            onClick={() => setKind(k.id)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              kind === k.id ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-gray-200 bg-surface text-gray-600 hover:bg-gray-50'
            }`}
          >
            {k.plural} ({k.id ? all.filter((o) => o.kind === k.id).length : all.length})
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <table className={table}>
        <thead className="bg-gray-50 text-[11px] text-gray-500">
          <tr>
            {['Organisation', 'Type', 'Contacts', 'Followers', 'Status', 'Last touch', ''].map((h, i) => (
              <th key={i} className={headCell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((org) => (
            <tr key={org.id} className="align-top hover:bg-gray-50">
              <td className={cell}>
                {org.website ? (
                  <a href={org.website} target="_blank" rel="noreferrer" className="font-semibold text-gray-900 hover:text-indigo-700">
                    {org.name}
                  </a>
                ) : (
                  <span className="font-semibold text-gray-900">{org.name}</span>
                )}
                {org.partOf && <p className="text-[11px] text-gray-500">{org.partOf}</p>}
              </td>
              <td className={`${cell} whitespace-nowrap`}>{kindLabel(org.kind)}</td>
              <td className={cell}>
                {org.contacts.length === 0 && <span className="text-gray-400">—</span>}
                <ul className="space-y-0.5">
                  {org.contacts.map((c, i) => (
                    <li key={i}>
                      {c.email ? (
                        <a href={`mailto:${c.email}`} title={c.email} className="font-medium text-indigo-700 hover:underline">
                          {c.name || c.email}
                        </a>
                      ) : (
                        <span className="font-medium">{c.name}</span>
                      )}
                      {c.role && <span className="text-gray-500"> · {c.role}</span>}
                    </li>
                  ))}
                </ul>
              </td>
              <td className={`${cell} whitespace-nowrap text-gray-600`}>
                {org.instagramFollowers === null && org.linkedinFollowers === null && <span className="text-gray-400">—</span>}
                {org.instagramFollowers !== null && <p>IG {compact.format(org.instagramFollowers)}</p>}
                {org.linkedinFollowers !== null && <p>LI {compact.format(org.linkedinFollowers)}</p>}
              </td>
              <td className={cell}>
                <select
                  aria-label={`Status of ${org.name}`}
                  value={org.status}
                  onChange={(e) => void setStatus(org, e.target.value as OutreachStatus)}
                  className="rounded-md border border-gray-200 bg-surface px-1.5 py-1 text-xs text-gray-800"
                >
                  {OUTREACH_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </td>
              <td className={`${cell} text-gray-600`}>
                {org.lastTouch ? (
                  <>
                    <p>{lastTouchLabel(org.lastTouch)}</p>
                    <p className="text-[11px] text-gray-500">
                      <TouchedAgo at={org.lastTouch.at} />
                    </p>
                  </>
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </td>
              <td className={`${cell} text-right`}>
                <EditButton label={`Edit ${org.name}`} onClick={() => setEditing({ org })} />
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-8 text-center text-gray-400">
                {orgs === null ? (error ? '—' : 'Loading…') : query.trim() || kind ? 'No organisations match' : 'No organisations yet'}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {editing && (
        <OrganisationDialog
          organisation={editing.org}
          kind={kind ?? undefined}
          onSave={async (input) => {
            put(editing.org ? await updateOrganisation(editing.org.id, input) : await createOrganisation(input))
            close()
          }}
          onDelete={async () => {
            await deleteOrganisation(editing.org!.id)
            setOrgs((list) => list && list.filter((o) => o.id !== editing.org!.id))
            close()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
