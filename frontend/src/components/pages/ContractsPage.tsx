import { ExternalLink } from 'lucide-react'
import type { Deal } from '../../data/deals'
import { contractsFrom } from '../../data/views'
import { formatDateRange, isWebAddress } from '../../format'
import { DealTypeBadge } from '../badges'
import { PageTitle, cell, headCell, table } from './common'

// A contract this close to its end is flagged: time to renew it or wrap it up.
const ENDING_SOON_DAYS = 30

type Props = {
  deals: Deal[] // every semester's
  query: string
  onSelect: (id: string) => void
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

function Ends({ daysLeft }: { daysLeft: number | null }) {
  if (daysLeft === null) return <span className="text-gray-400">No end date</span>
  if (daysLeft < 0) return <span className="font-semibold text-red-600">Ended {days(-daysLeft)} ago</span>
  const text = daysLeft === 0 ? 'Today' : `In ${days(daysLeft)}`
  return daysLeft <= ENDING_SOON_DAYS ? <span className="font-semibold text-amber-700">{text}</span> : <span>{text}</span>
}

export default function ContractsPage({ deals, query, onSelect }: Props) {
  const q = query.trim().toLowerCase()
  const rows = contractsFrom(deals).filter(({ deal }) => !q || deal.company.toLowerCase().includes(q))

  return (
    <div className="min-h-0 flex-1 overflow-auto px-6 pt-4 pb-6">
      <PageTitle title="Contracts" subtitle="Every signed deal, MoUs included, across all semesters: soonest to end first." />
      <table className={table}>
        <thead className="bg-gray-50 text-[11px] text-gray-500">
          <tr>
            {['Company', 'Type', 'Semester', 'Owner', 'Dates', 'Ends', 'Contract'].map((h) => (
              <th key={h} className={headCell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ deal, daysLeft }) => {
            const contract = deal.links.contract
            return (
              <tr key={deal.id} className="hover:bg-gray-50">
                <td className={cell}>
                  <button type="button" onClick={() => onSelect(deal.id)} className="font-semibold text-gray-900 hover:text-indigo-700">
                    {deal.company}
                  </button>
                </td>
                <td className={cell}>
                  <DealTypeBadge dealType={deal.dealType} />
                </td>
                <td className={`${cell} whitespace-nowrap`}>{deal.semester}</td>
                <td className={cell}>{deal.owner?.name ?? '—'}</td>
                <td className={`${cell} whitespace-nowrap text-gray-500`}>{formatDateRange(deal.startDate, deal.endDate) || '—'}</td>
                <td className={`${cell} whitespace-nowrap`}>
                  <Ends daysLeft={daysLeft} />
                </td>
                <td className={cell}>
                  {!contract ? (
                    <span className="text-amber-700">No link</span>
                  ) : isWebAddress(contract) ? (
                    <a
                      href={contract}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${deal.company}’s contract`}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                    >
                      Open <ExternalLink size={12} aria-hidden />
                    </a>
                  ) : (
                    contract
                  )}
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-8 text-center text-gray-400">
                {q ? 'No contracts match the search' : 'No signed deals yet'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
