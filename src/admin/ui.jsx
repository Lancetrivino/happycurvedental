// Small building blocks shared by the staff pages.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { Chat, Close, Mail, Phone } from '../components/Icons'
import { STATUS } from '../lib/status'
import { formatDate, formatTime } from '../lib/slots'
import { e164 } from './api'

export const panel = 'rounded-2xl bg-white ring-1 ring-line dark:bg-[#111F42] dark:ring-[#26386A]'
export const muted = 'text-muted dark:text-[#B4BCD0]'
export const strong = 'text-navy dark:text-[#F4EFE6]'
export const ring = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:focus-visible:ring-sparkle dark:ring-offset-[#0A1430]'

/** { me, clinic, reloadClinic, toast, pending } for every staff page. */
export const AdminContext = createContext(null)
export const useAdmin = () => useContext(AdminContext)

const LOOK = {
  primary: 'bg-navy text-white hover:bg-brand dark:bg-brand dark:hover:bg-[#2D5BC2]',
  secondary: `ring-1 ring-inset ring-line hover:bg-ice dark:ring-[#3A4F88] dark:hover:bg-[#14295A] ${strong}`,
  danger: 'bg-red-700 text-white hover:bg-red-800',
  quiet: `hover:bg-ice dark:hover:bg-[#14295A] ${strong}`,
}
export function Button({ look = 'primary', busy, className = '', children, ...props }) {
  return (
    <button type="button" {...props} disabled={busy || props.disabled} aria-busy={busy || undefined}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${ring} ${LOOK[look]} ${className}`}>
      {busy ? 'Saving…' : children}
    </button>
  )
}

export function Field({ label, hint, className = '', children, ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{hint && <span className={`font-normal ${muted}`}> ({hint})</span>}</label>
      {children ? children(id) : <input id={id} className="field min-w-0" {...props} />}
    </div>
  )
}

export const Problem = ({ children }) =>
  children ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-800 dark:bg-red-950/50 dark:text-red-200">{children}</p> : null
export const Note = ({ children }) => (
  <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-[14px] font-medium text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{children}</p>
)
export const Loading = ({ className = 'h-40' }) => (
  <div role="status" className={`animate-pulse rounded-2xl bg-ice dark:bg-[#111F42] ${className}`}><span className="sr-only">Loading</span></div>
)
export const Badge = ({ status }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold ${STATUS[status].badge}`}>{STATUS[status].label}</span>
)
export const PageTitle = ({ children, actions }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-[28px] leading-tight md:text-[32px]">{children}</h1>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
)

/** One-tap call, text and email. The text already has the appointment details in it. */
export function Contact({ b }) {
  const first = b.name.split(' ')[0]
  const upcoming = b.status === 'confirmed' && b.startsAt > new Date()
  const text = upcoming
    ? `Hi ${first}, this is The Happy Curve Dental Clinic. A reminder of ${b.patientName ? `${b.patientName}'s` : 'your'} visit on ${formatDate(b.date)} at ${formatTime(b.time)}. Please reply if you need to change it.`
    : `Hi ${first}, this is The Happy Curve Dental Clinic.`
  const cls = `grid h-11 w-11 shrink-0 place-items-center rounded-xl text-brand ring-1 ring-inset ring-line transition-colors hover:bg-ice dark:text-sparkle dark:ring-[#3A4F88] dark:hover:bg-[#14295A] ${ring}`
  return (
    <div className="flex gap-2">
      <a href={`tel:${e164(b.phone)}`} className={cls} aria-label={`Call ${b.name}`} title="Call"><Phone /></a>
      <a href={`sms:${e164(b.phone)}?&body=${encodeURIComponent(text)}`} className={cls} aria-label={`Text ${b.name}`} title="Text"><Chat /></a>
      {b.email && <a href={`mailto:${b.email}?subject=${encodeURIComponent('Your appointment at The Happy Curve Dental Clinic')}`} className={cls} aria-label={`Email ${b.name}`} title="Email"><Mail /></a>}
    </div>
  )
}

/** "First visit, HMO: Maxicare. Booked by Ana Cruz (parent)" */
export function VisitLine({ b }) {
  const parts = [{ new: 'First visit', existing: 'Returning patient' }[b.patientType], b.hmo && `HMO: ${b.hmo}`].filter(Boolean).join(', ')
  return (
    <>
      {parts && <p className={`text-[13px] ${muted}`}>{parts}</p>}
      {b.patientName && <p className={`text-[13px] ${muted}`}>Booked by {b.name}{b.relationship && ` (${b.relationship.toLowerCase()})`}</p>}
    </>
  )
}

/** Panel that slides over the page. The browser's <dialog> keeps the keyboard inside it and closes on Esc. */
export function Sheet({ title, onClose, children }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ''; d.close() }
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()}
      className="admin-sheet !m-0 !ml-auto h-dvh max-h-none w-full max-w-[460px] bg-white p-0 text-ink shadow-2xl dark:bg-[#111F42] dark:text-[#F4EFE6]">
      <div className="min-h-full p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id={id} className="text-[24px] leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-ice dark:hover:bg-[#14295A] ${muted} ${ring}`}><Close /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(onClose, 7000)
    return () => clearTimeout(t)
  }, [toast, onClose])
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
      {toast && (
        <div className="pointer-events-auto flex max-w-md items-center gap-4 rounded-xl bg-ink px-5 py-2 text-[14px] font-medium text-white shadow-xl dark:bg-[#F4EFE6] dark:text-navy">
          <span className="py-1.5">{toast.text}</span>
          {toast.undo && <button type="button" onClick={() => { onClose(); toast.undo() }} className="min-h-[44px] shrink-0 font-bold underline underline-offset-4">Undo</button>}
        </div>
      )}
    </div>
  )
}

/**
 * Loads data, and loads it again every `every` ms and when staff come back to the tab.
 * `key` says what is being shown: when it changes, the old data is cleared straight away.
 */
export function useLive(load, key, every = 0) {
  const [state, setState] = useState({ key: null })
  const latest = useRef({ key, load })
  latest.current = { key, load }
  const reload = useCallback(async () => {
    const k = latest.current.key
    try {
      const data = await latest.current.load()
      if (latest.current.key === k) setState({ key: k, data })
    } catch (error) {
      if (latest.current.key === k) setState((s) => ({ key: k, data: s.key === k ? s.data : undefined, error }))
    }
  }, [])
  useEffect(() => {
    reload()
    if (!every) return undefined
    const again = () => { if (!document.hidden) reload() }
    const t = setInterval(again, every)
    document.addEventListener('visibilitychange', again)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', again) }
  }, [key, every, reload])
  return state.key === key ? { ...state, reload } : { reload }
}
