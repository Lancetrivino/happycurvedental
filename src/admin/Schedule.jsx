// Two views: one day hour by hour, or a list of all bookings with filters and CSV download.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, Plus, Search } from '../components/Icons'
import { addDays, downloadCsv, quickRange } from '../lib/adminTools'
import { STATUS, STATUSES } from '../lib/status'
import { formatDate, formatTime } from '../lib/slots'
import { dayOf, errorText, getRange } from './api'
import { AppointmentRow, useActions } from './appointments'
import Day, { loadDay } from './Day'
import { Chips, With } from './dentists'
import { Badge, Button, Contact, Field, Loading, muted, PageTitle, panel, Problem, ring, strong, useAdmin, useLive, VisitLine } from './ui'

const chip = (on) => `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors ${ring} ${on ? 'bg-navy text-white dark:bg-brand' : `ring-1 ring-inset ring-line hover:bg-ice dark:ring-[#3A4F88] dark:hover:bg-[#14295A] ${strong}`}`

// Side by side needs room; on smaller screens everyone's day is one list.
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1280px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1280px)')
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

function DayView({ day, setDay }) {
  const { clinic, dentists } = useAdmin()
  const [who, setWho] = useState('') // '' = everyone
  const wide = useWide()
  const today = dayOf()
  const data = useLive(() => loadDay(clinic.branchId, day), `day ${day}`, 20_000)
  const act = useActions(data.reload, setDay)
  const name = { [today]: 'Today, ', [addDays(today, 1)]: 'Tomorrow, ', [addDays(today, -1)]: 'Yesterday, ' }[day] ?? ''
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-[20px]">{name}{formatDate(day, name ? { month: 'long', day: 'numeric' } : { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
        <div className="flex flex-wrap gap-2">
          <Button look="secondary" className="w-11 !px-0" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="h-5 w-5" /></Button>
          {day !== today && <Button look="secondary" onClick={() => setDay(today)}>Today</Button>}
          <Button look="secondary" className="w-11 !px-0" aria-label="Next day" onClick={() => setDay(addDays(day, 1))}><ChevronRight className="h-5 w-5" /></Button>
          <input type="date" aria-label="Go to date" className="field !w-[160px] !px-3 !py-2" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          <Button onClick={() => act.open('add', { day })}><Plus /> Add patient</Button>
        </div>
      </div>
      {data.error && <div className="mb-4"><Problem>{errorText(data.error)}</Problem></div>}
      {dentists.length > 1 && <div className="mb-4"><Chips label="Dentist" options={[['', 'All dentists'], ...dentists.map((d) => [d.id, d.name])]} value={who} onChange={setWho} /></div>}
      {!data.data ? !data.error && <Loading className="h-96" /> : dentists.length > 1 && !who && wide ? (
        <div className="space-y-6">
          {data.data.list.some((b) => !dentists.some((d) => d.id === b.dentistId) && !['cancelled', 'no_show'].includes(b.status)) && (
            <section><h3 className="mb-3 text-[18px]">No dentist yet</h3>
              <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>{data.data.list.filter((b) => !dentists.some((d) => d.id === b.dentistId) && !['cancelled', 'no_show'].includes(b.status)).map((b) => <li key={b.id} className="flex gap-5 px-5 py-4"><p className={`w-[74px] shrink-0 pt-0.5 font-display text-[17px] font-extrabold tabular-nums ${strong}`}>{formatTime(b.time)}</p><AppointmentRow b={b} act={act} /></li>)}</ul>
            </section>
          )}
          <div className="grid items-start gap-5 overflow-x-auto" style={{ gridTemplateColumns: `repeat(${dentists.length}, minmax(440px, 1fr))` }}>
            {dentists.map((d) => <section key={d.id} aria-label={d.name} className="p-px"><h3 className="mb-3 text-[18px]">{d.name}</h3><Day day={day} data={data.data} hours={clinic.hours} act={act} only={d.id} /></section>)}
          </div>
        </div>
      ) : <Day day={day} data={data.data} hours={clinic.hours} act={act} only={who || undefined} />}
      {act.sheet}
    </>
  )
}

const QUICK = [['upcoming', 'Upcoming'], ['week', 'This week'], ['month', 'This month'], ['past', 'Past'], ['all', 'All dates']]
const EDITABLE = ['confirmed', 'checked_in', 'in_chair', 'completed', 'no_show']

function ListView() {
  const { clinic, dentists, dentistName } = useAdmin()
  const [who, setWho] = useState('')
  const today = dayOf()
  const [range, setRange] = useState(quickRange('upcoming', today))
  const [status, setStatus] = useState('') // '' = all
  const [query, setQuery] = useState('')
  const data = useLive(() => getRange(clinic.branchId, range), `${range.from} ${range.to}`, 60_000)
  const act = useActions(data.reload)
  const matched = useMemo(() => {
    const q = query.trim().toLowerCase()
    const d = q.replace(/\D/g, '')
    return (data.data ?? []).filter((b) => (!who || (who === 'none' ? !b.dentistId : b.dentistId === who)) && (!q || [b.who, b.name, b.email, b.ref].some((v) => v.toLowerCase().includes(q)) || (d.length >= 4 && b.phone.replace(/\D/g, '').includes(d))))
  }, [data.data, query, who])
  const shown = matched.filter((b) => !status || b.status === status)
  const [limit, setLimit] = useState(100)
  useEffect(() => setLimit(100), [range, status, query, who])

  const statusCell = (b) =>
    !EDITABLE.includes(b.status) ? <Badge status={b.status} /> : (
      <select aria-label={`Status of ${b.who}`} value={b.status} disabled={act.saving === b.id} onChange={(e) => act.change(b, e.target.value)}
        className={`min-h-[36px] cursor-pointer rounded-full px-3 text-[13px] font-bold ${ring} ${STATUS[b.status].badge}`}>
        {EDITABLE.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
      </select>
    )
  const link = `min-h-[44px] rounded text-[13px] font-semibold hover:underline ${ring}`
  const actions = (b) => (
    <div className="flex gap-4">
      {b.status === 'pending' && <button type="button" className={`${link} text-brand dark:text-sparkle`} onClick={() => act.open('approve', { b })}>Approve</button>}
      {['pending', 'confirmed'].includes(b.status) && <button type="button" className={`${link} text-brand dark:text-sparkle`} onClick={() => act.open('move', { b })}>Change time</button>}
      {['pending', 'confirmed'].includes(b.status) && <button type="button" className={`${link} text-red-700 dark:text-red-300`} onClick={() => act.open('decline', { b })}>{b.status === 'pending' ? 'Decline' : 'Cancel'}</button>}
    </div>
  )

  return (
    <>
      <div className={`${panel} space-y-4 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="From" type="date" className="w-[calc(50%-6px)] sm:w-[170px]" value={range.from} max={range.to || undefined} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <Field label="To" type="date" className="w-[calc(50%-6px)] sm:w-[170px]" value={range.to} min={range.from || undefined} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          <div className="relative min-w-[220px] flex-1">
            <label htmlFor="find" className="label">Search</label>
            <Search className={`pointer-events-none absolute bottom-3.5 left-3.5 h-5 w-5 ${muted}`} />
            <input id="find" type="search" className="field !pl-11" placeholder="Name, phone or email" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Dates">
          {QUICK.map(([k, l]) => { const r = quickRange(k, today); const on = r.from === range.from && r.to === range.to; return <button key={k} type="button" aria-pressed={on} className={chip(on)} onClick={() => setRange(r)}>{l}</button> })}
        </div>
        {dentists.length > 1 && <Chips label="Dentist" options={[['', 'All dentists'], ...dentists.map((d) => [d.id, d.name]), ['none', 'No dentist yet']]} value={who} onChange={setWho} />}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4 dark:border-[#26386A]" role="group" aria-label="Status">
          {['', ...STATUSES].map((s) => <button key={s} type="button" aria-pressed={status === s} className={chip(status === s)} onClick={() => setStatus(s)}>{s ? STATUS[s].label : 'All'} <span className="font-normal tabular-nums opacity-80">{s ? matched.filter((b) => b.status === s).length : matched.length}</span></button>)}
        </div>
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className={`text-[14px] ${muted}`}>{data.data ? `${shown.length} booking${shown.length === 1 ? '' : 's'}` : ''}</p>
        <Button look="secondary" disabled={!shown.length} onClick={() => downloadCsv(shown.map((b) => ({ ...b, dentist: b.dentistId ? dentistName(b.dentistId) : '' })), today)}><Download /> Download CSV</Button>
      </div>
      {data.error && <div className="mb-4"><Problem>{errorText(data.error)}</Problem></div>}
      {!data.data ? !data.error && <Loading className="h-72" /> : !shown.length ? <p className={`${panel} px-5 py-10 text-center text-[15px] ${muted}`}>No bookings match. Try other dates or clear the search.</p> : (
        <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>
          {shown.slice(0, limit).map((b) => (
            <li key={b.id} className="grid gap-x-5 gap-y-2 px-4 py-4 sm:px-5 lg:grid-cols-[104px_minmax(0,1.1fr)_minmax(0,1fr)_124px_148px]">
              <p className={`text-[15px] font-bold ${strong}`}>{formatDate(b.date)}<span className="ml-2 font-normal lg:ml-0 lg:block">{formatTime(b.time)}</span></p>
              <div className="min-w-0"><p className={`break-words text-[15px] font-bold ${strong}`}>{b.who}</p><p className={`text-[13px] ${muted}`}>{b.phone}</p><VisitLine b={b} /></div>
              <div className="min-w-0 text-[14px]"><p>{b.service}</p><With id={b.dentistId} />{(b.cancelledReason || b.notes) && <p className={`mt-1 line-clamp-2 text-[13px] ${muted}`}>{b.cancelledReason || `“${b.notes}”`}</p>}<div className="hidden lg:block">{actions(b)}</div></div>
              <div>{statusCell(b)}</div>
              <div className="flex flex-wrap items-center justify-between gap-3"><Contact b={b} /><div className="lg:hidden">{actions(b)}</div></div>
            </li>
          ))}
        </ul>
      )}
      {shown.length > limit && <Button look="secondary" className="mt-4 w-full" onClick={() => setLimit(limit + 100)}>Show more</Button>}
      {act.sheet}
    </>
  )
}

export default function Schedule() {
  const [params, setParams] = useSearchParams()
  const list = params.get('view') === 'list'
  const day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day') : dayOf()
  return (
    <>
      <PageTitle actions={
        <div className="grid grid-cols-2 rounded-xl bg-ice p-1 dark:bg-[#111F42]" role="group" aria-label="View">
          {[['Day', false], ['All bookings', true]].map(([l, v]) => <button key={l} type="button" aria-pressed={list === v} onClick={() => setParams(v ? { view: 'list' } : {})} className={`min-h-[40px] rounded-lg px-4 text-[14px] font-semibold ${ring} ${list === v ? `bg-white shadow-sm dark:bg-brand ${strong}` : muted}`}>{l}</button>)}
        </div>}>Schedule</PageTitle>
      {list ? <ListView /> : <DayView day={day} setDay={(d) => setParams(d === dayOf() ? {} : { day: d })} />}
    </>
  )
}
