// One clinic day, hour by hour: patients, free times and closed times, with a gold line at the current time.
// With two or more dentists: `only` shows one dentist's day; without it, everyone's together.
import { Fragment } from 'react'
import { Plus } from '../components/Icons'
import { addDays } from '../lib/adminTools'
import { formatTime, fromDateKey, slotsForDay } from '../lib/slots'
import { dayOf, getClosed, getDay, timeOf, toISO } from './api'
import { AppointmentRow } from './appointments'
import { muted, panel, ring, strong, useAdmin } from './ui'

export const loadDay = async (branch, day) => {
  const [list, closed] = await Promise.all([getDay(branch, day), getClosed(branch, toISO(day), toISO(addDays(day, 1)))])
  return { list, closed }
}

export default function Day({ day, data, hours, act, only }) {
  const { dentists } = useAdmin()
  const now = new Date()
  const isToday = day === dayOf()
  const h = hours.find((x) => x.weekday === fromDateKey(day).getDay())
  const everyone = data.list.filter((b) => !['cancelled', 'no_show'].includes(b.status))
  const mine = (b) => !only || b.dentistId === only
  const active = everyone.filter(mine)
  const off = data.list.filter((b) => ['cancelled', 'no_show'].includes(b.status) && mine(b))

  // What to show for an empty hour: { free: [dentists] }, { closed: block } or null (nothing)
  function empty(s, e) {
    const block = (id) => data.closed.find((c) => (c.dentist_id ?? null) === id && new Date(c.starts_at) < e && new Date(c.ends_at) > s)
    const here = everyone.filter((b) => b.startsAt < e && b.endsAt > s)
    if (here.some(mine) && (only || dentists.length < 2)) return null
    const closed = block(null) ?? (only ? block(only) : null)
    if (closed) return here.some(mine) ? null : { closed }
    const working = dentists.filter((d) => !block(d.id))
    if (dentists.length && !working.length) return here.length ? null : { closed: { reason: 'No dentist available' } }
    if (here.length >= Math.min(h.capacity, Math.max(working.length, 1))) return null
    const free = working.filter((d) => !here.some((b) => b.dentistId === d.id) && (!only || d.id === only))
    return dentists.length && !free.length ? null : { free }
  }
  const slots = !h ? [] : slotsForDay(day, { hours: { [h.weekday]: { open: h.opens.slice(0, 5), close: h.closes.slice(0, 5) } }, slotMinutes: h.slot_min })
    .map((time) => ({ time, s: new Date(toISO(day, time)) }))
    .map((x) => ({ ...x, e: new Date(+x.s + h.slot_min * 60000) }))
    .filter(({ e }) => e > now)
    .map((x) => ({ ...x, row: empty(x.s, x.e) })).filter((x) => x.row)
  const rows = [...active.map((b) => ({ s: b.startsAt, time: b.time, b })), ...slots].sort((a, b) => a.s - b.s || (a.b ? -1 : 1))
  const nowAt = isToday && rows.length ? rows.findIndex((r) => r.s > now) : -1
  const line = <li className="relative h-0" aria-label={`Now, ${formatTime(timeOf())}`}><span className="absolute inset-x-0 -top-px h-0.5 bg-sparkle" /><span className="absolute -top-[5px] left-0 h-2.5 w-2.5 rounded-full bg-sparkle" /></li>

  return (
    <>
      {!rows.length ? (
        <p className={`${panel} px-5 py-10 text-center text-[15px] ${muted}`}>{!h ? 'The clinic is closed on this day.' : isToday ? 'No more appointments or free times today.' : 'No appointments or free times on this day.'}</p>
      ) : (
        <ol className={`${panel} overflow-hidden`}>
          {rows.map((r, i) => (
            <Fragment key={r.b?.id ?? r.time}>
              {i === nowAt && i > 0 && line}
              <li className={`flex gap-3 border-b border-line px-4 last:border-0 dark:border-[#26386A] sm:gap-5 sm:px-5 ${r.b ? 'py-4' : 'items-center bg-cream/70 py-1 dark:bg-[#0A1430]/40'}`}>
                <p className={`w-[74px] shrink-0 whitespace-nowrap tabular-nums ${r.b ? `pt-0.5 font-display text-[17px] font-extrabold ${strong}` : `text-[14px] ${muted}`}`}>{formatTime(r.time)}</p>
                {r.b ? <AppointmentRow b={r.b} act={act} hideDentist={Boolean(only)} />
                  : r.row.closed ? <p className={`flex min-h-[44px] items-center text-[14px] ${muted}`}>{only && r.row.closed.dentist_id ? 'Off' : 'Closed'}{r.row.closed.reason && `: ${r.row.closed.reason}`}</p>
                  : (
                    <button type="button" onClick={() => act.open('add', { day, time: r.time, dentist: r.row.free.length === 1 && dentists.length > 1 ? r.row.free[0].id : undefined })}
                      aria-label={`Add a patient at ${formatTime(r.time)}${only ? ` with ${r.row.free[0].name}` : ''}`}
                      className={`group flex min-h-[44px] flex-1 items-center justify-between gap-3 rounded-lg text-left text-[14px] ${muted} ${ring}`}>
                      <span>{!only && dentists.length > 1 ? `Free: ${r.row.free.map((d) => d.name).join(', ')}` : 'Free'}</span>
                      <span className="flex shrink-0 items-center gap-1.5 font-semibold text-brand group-hover:underline dark:text-sparkle"><Plus className="h-4 w-4" /> Add patient</span>
                    </button>
                  )}
              </li>
            </Fragment>
          ))}
        </ol>
      )}
      {off.length > 0 && (
        <details className="mt-3">
          <summary className={`cursor-pointer py-3 text-[14px] font-semibold ${muted}`}>Cancelled and no-show ({off.length})</summary>
          <ul className={`space-y-1.5 text-[14px] ${muted}`}>
            {off.map((b) => <li key={b.id}>{formatTime(b.time)}, {b.who}: {b.status === 'no_show' ? 'no-show' : `cancelled${b.cancelledReason ? `. ${b.cancelledReason}` : ''}`}</li>)}
          </ul>
        </details>
      )}
    </>
  )
}
