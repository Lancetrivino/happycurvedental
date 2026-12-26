// Braces calendar: who is due, who came, who will pay later and who missed their date.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from '../components/Icons'
import { formatDate, fromDateKey, toDateKey } from '../lib/slots'
import { dayOf, errorText, getBracesCalendar, prettyPhone } from './api'
import { BracesVisit, MoveAdjustment, VISIT, VisitBadge } from './braces'
import { peso } from './money'
import { Button, Contact, Loading, muted, PageTitle, panel, Problem, ring, strong, useLive } from './ui'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const shift = (month, n) => { const d = fromDateKey(`${month}-01`); return toDateKey(new Date(d.getFullYear(), d.getMonth() + n, 1)).slice(0, 7) }

function Person({ r, open, showDate }) {
  const waiting = ['scheduled', 'missed'].includes(r.status)
  const b = { id: r.contract_id, name: r.name, patient_id: r.patient_id, monthly: Number(r.monthly), balance: Number(r.balance), due: r.due }
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/admin/patients/${r.patient_id}?tab=payments`} className={`rounded text-[16px] font-bold hover:underline ${strong} ${ring}`}>{r.name}</Link>
          <p className={`text-[14px] ${muted}`}>{showDate && `Was due ${formatDate(r.due)}. `}{r.balance > 0 ? `${peso(r.balance)} left` : 'Fully paid'}</p>
        </div>
        {!showDate && <VisitBadge status={r.status} />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {waiting && <><Button onClick={() => open('visit', b)}>Record visit</Button><Button look="secondary" onClick={() => open('move', b)}>Change date</Button></>}
        <Contact b={{ name: r.name, phone: prettyPhone(r.phone), email: r.email }} />
      </div>
    </li>
  )
}

export default function BracesPage() {
  const today = dayOf()
  const [params, setParams] = useSearchParams()
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('month') ?? '') ? params.get('month') : today.slice(0, 7)
  const [day, setDay] = useState(today)
  const [sheet, setSheet] = useState(null)
  const first = fromDateKey(`${month}-01`)
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const { data, error, reload } = useLive(() => getBracesCalendar(`${month}-01`, `${month}-${length}`), `braces ${month}`, 60_000)
  const go = (m) => { setParams(m === today.slice(0, 7) ? {} : { month: m }); setDay(m === today.slice(0, 7) ? today : `${m}-01`) }
  const open = (kind, b) => setSheet({ kind, b })
  const done = () => { setSheet(null); reload() }
  const missed = data?.filter((r) => r.status === 'missed') ?? []
  const inMonth = data?.filter((r) => r.due.startsWith(month)) ?? []
  const on = (d) => inMonth.filter((r) => r.due === d)
  const picked = on(day)
  return (
    <>
      <PageTitle>Braces calendar</PageTitle>
      {error && <div className="mb-5"><Problem>{errorText(error)}</Problem></div>}
      {!data ? !error && <Loading className="h-[480px]" /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
          <div className="min-w-0 space-y-6">
            <section className={`${panel} p-3 sm:p-5`} aria-labelledby="month">
              <div className="mb-4 flex flex-wrap items-center gap-2 px-1">
                <h2 id="month" className="mr-auto text-[22px]">{first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</h2>
                {month !== today.slice(0, 7) && <Button look="secondary" onClick={() => go(today.slice(0, 7))}>This month</Button>}
                <Button look="secondary" className="w-11 !px-0" aria-label="Previous month" onClick={() => go(shift(month, -1))}><ChevronLeft className="h-5 w-5" /></Button>
                <Button look="secondary" className="w-11 !px-0" aria-label="Next month" onClick={() => go(shift(month, 1))}><ChevronRight className="h-5 w-5" /></Button>
              </div>
              <div aria-hidden="true" className={`grid grid-cols-7 pb-2 text-center text-[13px] font-semibold ${muted}`}>{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-line ring-1 ring-line dark:bg-[#26386A] dark:ring-[#26386A]">
                {Array.from({ length: first.getDay() }, (_, i) => <span key={`b${i}`} className="bg-cream dark:bg-[#0D1836]" />)}
                {Array.from({ length }, (_, i) => {
                  const d = `${month}-${String(i + 1).padStart(2, '0')}`
                  const list = on(d)
                  return (
                    <button key={d} type="button" aria-pressed={day === d} aria-label={`${formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${list.length ? list.map((r) => `${r.name}, ${VISIT[r.status].label.toLowerCase()}`).join('; ') : 'no adjustments'}`} onClick={() => setDay(d)}
                      className={`flex min-h-[60px] min-w-0 flex-col items-stretch gap-1 p-1.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:min-h-[92px] sm:p-2 ${day === d ? 'bg-ice ring-2 ring-inset ring-brand dark:bg-[#14295A] dark:ring-sparkle' : 'bg-white hover:bg-cream dark:bg-[#111F42] dark:hover:bg-[#14295A]'}`}>
                      <span className={`grid h-6 w-6 place-items-center rounded-full text-[13px] font-bold tabular-nums ${d === today ? 'bg-sparkle text-navy' : strong}`}>{i + 1}</span>
                      <span className="flex flex-wrap gap-1 sm:hidden">{list.slice(0, 4).map((r) => <span key={r.id} className={`h-2 w-2 rounded-full ${VISIT[r.status].dot}`} />)}</span>
                      <span className="hidden min-w-0 flex-col gap-1 sm:flex">{list.slice(0, 2).map((r) => <span key={r.id} className={`truncate rounded-md px-1.5 py-0.5 text-[12px] font-semibold ${VISIT[r.status].badge}`}>{r.name}</span>)}{list.length > 2 && <span className={`px-1 text-[12px] font-semibold ${muted}`}>{list.length - 2} more</span>}</span>
                    </button>
                  )
                })}
                {Array.from({ length: (7 - ((first.getDay() + length) % 7)) % 7 }, (_, i) => <span key={`e${i}`} className="bg-cream dark:bg-[#0D1836]" />)}
              </div>
              <ul className={`mt-4 flex flex-wrap gap-x-5 gap-y-2 px-1 text-[13px] ${muted}`}>{Object.entries(VISIT).map(([k, x]) => <li key={k} className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${x.dot}`} />{x.label}, {inMonth.filter((r) => r.status === k).length}</li>)}</ul>
            </section>
            <section aria-live="polite">
              <h2 className="mb-3 text-[20px]">{day === today ? 'Today' : formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
              {picked.length ? <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>{picked.map((r) => <Person key={r.id} r={r} open={open} />)}</ul> : <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>No adjustments on this day.</p>}
            </section>
          </div>
          <section aria-labelledby="missed">
            <h2 id="missed" className="mb-3 text-[20px]">Missed their date{missed.length > 0 && ` (${missed.length})`}</h2>
            {missed.length ? <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>{missed.map((r) => <Person key={r.id} r={r} open={open} showDate />)}</ul> : <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>Nobody has missed their adjustment. Start a contract from a patient’s Payments tab to see them here.</p>}
          </section>
        </div>
      )}
      {sheet?.kind === 'visit' && <BracesVisit b={sheet.b} onClose={() => setSheet(null)} onDone={done} />}
      {sheet?.kind === 'move' && <MoveAdjustment b={sheet.b} onClose={() => setSheet(null)} onDone={done} />}
    </>
  )
}
