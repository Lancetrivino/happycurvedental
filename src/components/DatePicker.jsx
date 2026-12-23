import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from './Icons'
import { fromDateKey, toDateKey } from '../lib/slots'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Month calendar for the booking form. Only dates in `available` (YYYY-MM-DD keys)
// can be picked; closed days, blocked dates and days out of range are shown faded.
// Arrow keys move between available days; Enter/Space picks.
export default function DatePicker({ available, value, onChange, id }) {
  const availableSet = useMemo(() => new Set(available), [available])
  const first = available[0] ? fromDateKey(available[0]) : new Date()
  const last = available.length ? fromDateKey(available[available.length - 1]) : first

  const start = value ? fromDateKey(value) : first
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() })
  const [dir, setDir] = useState(0) // -1 / 1: which way the month slides in
  const gridRef = useRef(null)

  const monthIndex = (y, m) => y * 12 + m
  const canPrev = monthIndex(view.y, view.m) > monthIndex(first.getFullYear(), first.getMonth())
  const canNext = monthIndex(view.y, view.m) < monthIndex(last.getFullYear(), last.getMonth())

  const go = (step) => {
    const d = new Date(view.y, view.m + step, 1)
    setDir(step)
    setView({ y: d.getFullYear(), m: d.getMonth() })
  }

  // Cells: blanks before the 1st, then each day of the month.
  const cells = useMemo(() => {
    const lead = new Date(view.y, view.m, 1).getDay()
    const days = new Date(view.y, view.m + 1, 0).getDate()
    return [
      ...Array(lead).fill(null),
      ...Array.from({ length: days }, (_, i) => toDateKey(new Date(view.y, view.m, i + 1))),
    ]
  }, [view])

  const todayKey = toDateKey(new Date())
  const monthLabel = new Date(view.y, view.m, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })

  // Keyboard: move focus to the previous/next available day (switching month if needed).
  const onKeyDown = (e, key) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    if (!(e.key in moves)) return
    e.preventDefault()
    const sorted = available
    const d = fromDateKey(key)
    let target = null
    for (let i = 1; i <= 62; i++) {
      const k = toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + moves[e.key] * i))
      if (availableSet.has(k)) { target = k; break }
      if (k < sorted[0] || k > sorted[sorted.length - 1]) break
    }
    if (!target) return
    const t = fromDateKey(target)
    if (t.getMonth() !== view.m || t.getFullYear() !== view.y) {
      setDir(target > key ? 1 : -1)
      setView({ y: t.getFullYear(), m: t.getMonth() })
    }
    requestAnimationFrame(() => gridRef.current?.querySelector(`[data-key="${target}"]`)?.focus())
  }

  // The one day that is reachable with Tab: the selected day, else the first available in view.
  const tabKey = cells.includes(value) ? value : cells.find((k) => k && availableSet.has(k))

  return (
    <div id={id} className="rounded-[28px] border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="font-serif text-[22px] text-navy dark:text-[#F4EFE6]" aria-live="polite">{monthLabel}</p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={!canPrev}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line dark:border-[#26386A] text-navy dark:text-[#F4EFE6] transition duration-300 ease-lux hover:border-brand hover:text-brand dark:hover:text-sparkle disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={!canNext}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line dark:border-[#26386A] text-navy dark:text-[#F4EFE6] transition duration-300 ease-lux hover:border-brand hover:text-brand dark:hover:text-sparkle disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-[0.1em] text-muted dark:text-[#B4BCD0]" aria-hidden="true">
        {WEEKDAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>

      {/* key: remount so the month glides in when it changes */}
      <div
        key={`${view.y}-${view.m}`}
        ref={gridRef}
        className={`mt-1 grid grid-cols-7 gap-y-1 ${dir > 0 ? 'animate-[monthNext_0.45s_cubic-bezier(0.22,1,0.36,1)_both]' : dir < 0 ? 'animate-[monthPrev_0.45s_cubic-bezier(0.22,1,0.36,1)_both]' : ''}`}
        role="radiogroup"
        aria-label={`Available dates, ${monthLabel}`}
      >
        {cells.map((key, i) => {
          if (!key) return <span key={`blank-${i}`} />
          const day = fromDateKey(key).getDate()
          const open = availableSet.has(key)
          const on = key === value
          const label = fromDateKey(key).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })
          return (
            <div key={key} className="flex justify-center">
              <button
                type="button"
                data-key={key}
                role="radio"
                aria-checked={on}
                aria-label={open ? label : `${label}, not available`}
                disabled={!open}
                tabIndex={key === tabKey ? 0 : -1}
                onClick={() => onChange(key)}
                onKeyDown={(e) => onKeyDown(e, key)}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full text-[15px] transition duration-300 ease-lux sm:h-11 sm:w-11 ${
                  on
                    ? 'bg-navy dark:bg-brand font-semibold text-white shadow-[0_8px_20px_rgba(16,43,102,0.25)] dark:shadow-black/30'
                    : open
                      ? 'font-medium text-navy dark:text-[#F4EFE6] hover:bg-ice dark:hover:bg-[#14295A]'
                      : 'cursor-default text-muted/35 dark:text-[#B4BCD0]/35'
                }`}
              >
                {day}
                {key === todayKey && (
                  <span className={`absolute bottom-1.5 h-1 w-1 rounded-full ${on ? 'bg-sky' : 'bg-brand'}`} aria-hidden="true" />
                )}
              </button>
            </div>
          )
        })}
      </div>

      <p className="mt-4 flex items-center gap-2 border-t border-line dark:border-[#26386A] pt-4 text-[12.5px] text-muted dark:text-[#B4BCD0]">
        <span className="h-1 w-1 rounded-full bg-brand" aria-hidden="true" /> Today · Faded days are closed
      </p>
    </div>
  )
}
