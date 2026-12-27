// Choosing a dentist. All of this stays hidden while the clinic has only one.
import { useEffect, useState } from 'react'
import { getAvailability } from './api'
import { muted, ring, strong, useAdmin } from './ui'

const STATE = { free: 'Free', busy: 'Has a patient then', off: 'Off then' }

/** Buttons with who is free at that time. Picks the usual dentist, or the only free one, until staff choose. */
export function DentistPicker({ value, onChange, usual, day, time, minutes, except }) {
  const { clinic, dentists } = useAdmin()
  const [states, setStates] = useState({})
  const many = dentists.length > 1
  useEffect(() => {
    if (!many || !day || !time) return undefined
    let stop = false
    getAvailability(clinic.branchId, day, time, minutes, except).then((s) => { if (!stop) setStates(s) }).catch(() => { if (!stop) setStates({}) })
    return () => { stop = true }
  }, [many, clinic.branchId, day, time, minutes, except])
  useEffect(() => {
    if (!many || value) return
    const free = dentists.filter((d) => states[d.id] === 'free')
    const pick = dentists.find((d) => d.id === usual) ?? (free.length === 1 ? free[0] : null)
    if (pick) onChange(pick.id)
  }, [many, value, usual, states]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!many) return null
  return (
    <fieldset>
      <legend className="mb-2 text-[15px] font-bold">Which dentist?</legend>
      <div className="grid grid-cols-2 gap-2">
        {dentists.map((d) => {
          const on = value === d.id
          const s = states[d.id]
          return (
            <button key={d.id} type="button" aria-pressed={on} onClick={() => onChange(d.id)}
              className={`min-h-[60px] rounded-xl px-3.5 py-2 text-left ring-inset transition-colors ${ring} ${on ? 'bg-ice ring-2 ring-brand dark:bg-[#14295A] dark:ring-sparkle' : 'ring-1 ring-line hover:bg-cream dark:ring-[#3A4F88] dark:hover:bg-[#14295A]/60'}`}>
              <span className={`block text-[15px] font-semibold ${strong}`}>{d.name}</span>
              {s && <span className={`block text-[13px] ${s === 'free' ? 'text-emerald-700 dark:text-emerald-300' : 'text-[#94641C] dark:text-sparkle'}`}>{STATE[s]}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Filter buttons: [['', 'All', 12], [id, 'Dr. Reyes', 7]] */
export function Chips({ label, options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(([k, l, n]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors ${ring} ${value === k ? 'bg-navy text-white dark:bg-brand' : `ring-1 ring-inset ring-line hover:bg-ice dark:ring-[#3A4F88] dark:hover:bg-[#14295A] ${strong}`}`}>
          {l}{n != null && <span className="font-normal tabular-nums opacity-80">{n}</span>}
        </button>
      ))}
    </div>
  )
}

/** Why a time can't be used, or '' if the error is something else. */
export const busyText = (code, name = 'That dentist') => ({
  slot_busy: 'All dentists or chairs are taken at that time.',
  dentist_busy: `${name} already has a patient at that time.`,
  dentist_off: `${name} is off at that time.`,
})[code] ?? ''

/** With Dr. Reyes / No dentist yet */
export function With({ id, className = '' }) {
  const { dentists, dentistName } = useAdmin()
  if (dentists.length < 2 && !(id && !dentists.some((d) => d.id === id))) return null
  return <p className={`text-[13px] font-semibold ${id ? muted : 'text-[#94641C] dark:text-sparkle'} ${className}`}>{id ? dentistName(id) : 'No dentist yet'}</p>
}
