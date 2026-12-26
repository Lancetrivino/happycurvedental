// One clinic day, hour by hour: patients, free times and closed times, with a gold line at the current time.
import { Fragment } from 'react'
import { Plus } from '../components/Icons'
import { formatTime, fromDateKey, slotsForDay } from '../lib/slots'
import { getClosed, getDay, timeOf, toISO, dayOf } from './api'
import { addDays } from '../lib/adminTools'
import { AppointmentRow } from './appointments'
import { muted, panel, ring, strong } from './ui'

export const loadDay = async (branch, day) => {
  const [list, closed] = await Promise.all([getDay(branch, day), getClosed(branch, toISO(day), toISO(addDays(day, 1)))])
  return { list, closed }
}

export default function Day({ day, data, hours, act }) {
  const now = new Date()
  const isToday = day === dayOf()
  const h = hours.find((x) => x.weekday === fromDateKey(day).getDay())
  const active = data.list.filter((b) => !['cancelled', 'no_show'].includes(b.status))
  const off = data.list.filter((b) => ['cancelled', 'no_show'].includes(b.status))

  const free = !h ? [] : slotsForDay(day, { hours: { [h.weekday]: { open: h.opens.slice(0, 5), close: h.closes.slice(0, 5) } }, slotMinutes: h.slot_min })
    .map((time) => ({ time, s: new Date(toISO(day, time)) }))
    .map((x) => ({ ...x, e: new Date(+x.s + h.slot_min * 60000) }))
    .filter(({ s, e }) => e > now && !active.some((b) => b.startsAt < e && b.endsAt > s))
    .map((x) => ({ ...x, closed: data.closed.find((c) => new Date(c.starts_at) < x.e && new Date(c.ends_at) > x.s) }))
  const rows = [...active.map((b) => ({ s: b.startsAt, time: b.time, b })), ...free].sort((a, b) => a.s - b.s)
  const nowAt = isToday && rows.length ? rows.findIndex((r) => r.s > now) : -1
  const line = <li className="relative h-0" aria-label={`Now, ${formatTime(timeOf())}`}><span className="absolute inset-x-0 -top-px h-0.5 bg-sparkle" /><span className="absolute -top-[5px] left-0 h-2.5 w-2.5 rounded-full bg-sparkle" /></li>

  return (
    <>
      {!rows.length ? (
        <p className={`${panel} px-5 py-10 text-center text-[15px] ${muted}`}>{!h ? 'The clinic is closed on this day.' : isToday ? 'No more appointments or free times today.' : 'There were no appointments on this day.'}</p>
      ) : (
        <ol className={`${panel} overflow-hidden`}>
          {rows.map((r, i) => (
            <Fragment key={r.b?.id ?? r.time}>
              {i === nowAt && i > 0 && line}
              <li className={`flex gap-3 border-b border-line px-4 last:border-0 dark:border-[#26386A] sm:gap-5 sm:px-5 ${r.b ? 'py-4' : 'items-center bg-cream/70 py-1 dark:bg-[#0A1430]/40'}`}>
                <p className={`w-[74px] shrink-0 whitespace-nowrap tabular-nums ${r.b ? `pt-0.5 font-display text-[17px] font-extrabold ${strong}` : `text-[14px] ${muted}`}`}>{formatTime(r.time)}</p>
                {r.b ? <AppointmentRow b={r.b} act={act} />
                  : r.closed ? <p className={`flex min-h-[44px] items-center text-[14px] ${muted}`}>Closed{r.closed.reason && `: ${r.closed.reason}`}</p>
                  : (
                    <button type="button" onClick={() => act.open('add', { day, time: r.time })} aria-label={`Add a patient at ${formatTime(r.time)}`}
                      className={`group flex min-h-[44px] flex-1 items-center justify-between rounded-lg text-left text-[14px] ${muted} ${ring}`}>
                      Free <span className="flex items-center gap-1.5 font-semibold text-brand group-hover:underline dark:text-sparkle"><Plus className="h-4 w-4" /> Add patient</span>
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
