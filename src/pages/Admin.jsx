import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Logo from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import {
  addBlockedDate,
  adminIsSignedIn,
  adminSignIn,
  adminSignOut,
  deleteBooking,
  getBlockedDates,
  listBookings,
  removeBlockedDate,
  updateBookingStatus,
} from '../lib/bookingStore'
import { downloadCsv, manilaToday, quickRange } from '../lib/adminTools'
import { notifyPatient } from '../lib/notify'
import { formatDate, formatTime } from '../lib/slots'
import { Chat, Download, Mail, Phone, Search, SignOut } from '../components/Icons'

// Statuses that email the patient. Confirming doesn't: staff contact the patient themselves
// (Call / Text / Email buttons). pending, done and no-show don't email either.
const EMAIL_ON = ['cancelled']

// The admin logo stays on /admin: clicking it scrolls back to the top of the dashboard.
function AdminLogo() {
  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }
  // Below 360px the small "Dental clinic" line is hidden so the header fits on one line.
  return (
    <div className="max-[359px]:[&_.logo-sub]:hidden">
      <Logo to="/admin" label="The Happy Curve Dental Clinic, booking dashboard" onClick={toTop} />
    </div>
  )
}

const STATUSES = ['pending', 'confirmed', 'done', 'no-show', 'cancelled']
const badge = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  confirmed: 'bg-ice text-[#1F4AA8] dark:bg-[#14295A] dark:text-sparkle',
  done: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  'no-show': 'bg-zinc-200 text-zinc-700 dark:bg-zinc-700/50 dark:text-zinc-200',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200',
}

function SignIn({ onSignedIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!email.trim()) next.email = 'Enter your staff email.'
    if (!password) next.password = 'Enter your password.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await adminSignIn(email, password)
      onSignedIn()
    } catch (err) {
      setErrors({ form: err.message })
      setBusy(false)
    }
  }
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-cream dark:bg-[#0A1430] px-5">
      <ThemeToggle className="absolute right-5 top-5" />
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-3xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-8">
        <AdminLogo />
        <h1 className="mt-8 text-[30px]">Staff sign in</h1>
        <p className="mt-2 text-[14px] text-muted dark:text-[#B4BCD0]">For clinic staff only.</p>
        <label htmlFor="em" className="label mt-6">Email</label>
        <input
          id="em"
          type="email"
          autoComplete="username"
          className="field"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setErrors({}) }}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'em-err' : undefined}
          autoFocus
        />
        {errors.email && <p id="em-err" className="mt-1.5 text-[13px] font-medium text-red-700 dark:text-red-300">{errors.email}</p>}
        <label htmlFor="pw" className="label mt-4">Password</label>
        <input
          id="pw"
          type="password"
          autoComplete="current-password"
          className="field"
          value={password}
          onChange={(e) => { setPassword(e.target.value); setErrors({}) }}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'pw-err' : undefined}
        />
        {errors.password && <p id="pw-err" className="mt-1.5 text-[13px] font-medium text-red-700 dark:text-red-300">{errors.password}</p>}
        {errors.form && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-[14px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">{errors.form}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}

const STATUS_LABEL = { pending: 'Pending', confirmed: 'Confirmed', done: 'Done', 'no-show': 'No-show', cancelled: 'Cancelled' }
const DEFAULT_STATUSES = STATUSES.filter((s) => s !== 'cancelled')
const QUICK = [
  ['upcoming', 'Upcoming'],
  ['week', 'This week'],
  ['month', 'This month'],
  ['past', 'Past'],
]
const EMAIL_SUBJECT = 'Your appointment at The Happy Curve Dental Clinic'
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x))

const chip = (on) =>
  `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold transition-colors ${
    on
      ? 'bg-navy text-white dark:bg-brand'
      : 'bg-white text-navy ring-1 ring-line hover:bg-ice dark:bg-[#111F42] dark:text-[#F4EFE6] dark:ring-[#26386A] dark:hover:bg-[#14295A]'
  }`
const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:ring-offset-[#0A1430]'

function StatusBadge({ status }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-[12px] font-semibold ${badge[status]}`}>{STATUS_LABEL[status]}</span>
}

// One-tap call / text / email. 44px targets so they're easy to hit on a phone.
function ContactButtons({ b }) {
  const tel = b.phone.replace(/[^\d+]/g, '')
  const btn = `flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand ring-1 ring-line transition-colors hover:bg-ice dark:bg-[#111F42] dark:text-sparkle dark:ring-[#26386A] dark:hover:bg-[#14295A] ${focusRing}`
  return (
    <div className="flex gap-2">
      <a href={`tel:${tel}`} className={btn} aria-label={`Call ${b.name}`} title="Call">
        <Phone className="h-5 w-5" />
      </a>
      <a href={`sms:${tel}`} className={btn} aria-label={`Text ${b.name}`} title="Text">
        <Chat className="h-5 w-5" />
      </a>
      {b.email && (
        <a href={`mailto:${b.email}?subject=${encodeURIComponent(EMAIL_SUBJECT)}`} className={btn} aria-label={`Email ${b.name}`} title="Email">
          <Mail className="h-5 w-5" />
        </a>
      )}
    </div>
  )
}

function TodayCard({ bookings, today }) {
  const list = bookings.filter((b) => b.date === today && b.status !== 'cancelled').sort((a, b) => a.time.localeCompare(b.time))
  const pending = list.filter((b) => b.status === 'pending').length
  return (
    <section aria-labelledby="today-h" className="rounded-3xl bg-white p-6 ring-1 ring-line dark:bg-[#111F42] dark:ring-[#26386A] md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="today-h" className="text-[26px] md:text-[30px]">
          Today · {formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
        </h2>
        {list.length > 0 && (
          <p className="text-[14px] font-semibold text-muted dark:text-[#B4BCD0]">
            {plural(list.length, 'appointment')} · {pending} pending
          </p>
        )}
      </div>
      {list.length === 0 ? (
        <p className="mt-4 text-[15px] text-muted dark:text-[#B4BCD0]">No appointments today.</p>
      ) : (
        <ul className="mt-5 divide-y divide-line dark:divide-[#26386A]">
          {list.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
              <span className="w-[92px] shrink-0 whitespace-nowrap font-serif text-[20px] text-navy dark:text-[#F4EFE6]">{formatTime(b.time)}</span>
              <span className="min-w-0 flex-1 basis-[180px]">
                <span className="block font-semibold text-navy dark:text-[#F4EFE6]">{b.patientName || b.name}</span>
                <span className="block text-[14px] text-muted dark:text-[#B4BCD0]">{b.service}</span>
                <span className="block text-[13px] text-muted dark:text-[#B4BCD0]">{visitLine(b)}</span>
              </span>
              <StatusBadge status={b.status} />
              <ContactButtons b={b} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(onClose, 6000)
    return () => clearTimeout(id)
  }, [toast, onClose])
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4" role="status" aria-live="polite">
      {toast && (
        <div className={`pointer-events-auto flex max-w-md items-start gap-4 rounded-2xl px-5 py-4 text-[14px] font-medium shadow-xl dark:shadow-black/30 ${toast.ok ? 'bg-navy text-white dark:bg-brand' : 'bg-red-700 text-white'}`}>
          <span>{toast.text}</span>
          <button onClick={onClose} className="shrink-0 font-semibold underline">Dismiss</button>
        </div>
      )}
    </div>
  )
}

function StatusSelect({ b, onChange }) {
  return (
    <>
      <label className="sr-only" htmlFor={`st-${b.id}`}>Status for {b.patientName || b.name}</label>
      <select
        id={`st-${b.id}`}
        value={b.status}
        onChange={(e) => onChange(b, e.target.value)}
        className={`min-h-[36px] rounded-full px-3 py-1.5 text-[13px] font-semibold ${focusRing} ${badge[b.status]}`}
      >
        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
      </select>
    </>
  )
}

function Dashboard({ onSignOut }) {
  const [bookings, setBookings] = useState([])
  const [blocked, setBlocked] = useState([])
  const [newBlock, setNewBlock] = useState({ date: '', reason: '' })
  const [blockError, setBlockError] = useState('')
  const [actionError, setActionError] = useState('')
  const today = manilaToday()

  // Filters (applied in the browser to the loaded bookings).
  const [statuses, setStatuses] = useState(DEFAULT_STATUSES)
  const [range, setRange] = useState({ from: '', to: '' })
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('') // query, debounced 250ms
  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim().toLowerCase()), 250)
    return () => clearTimeout(id)
  }, [query])

  const refresh = useCallback(async () => {
    try {
      const [b, d] = await Promise.all([listBookings(), getBlockedDates()])
      setBookings(b)
      setBlocked(d)
    } catch (err) {
      setActionError(err.message)
    }
  }, [])

  // Runs a change, shows a short message if it fails, and always reloads the list.
  const act = async (fn) => {
    setActionError('')
    try {
      await fn()
    } catch (err) {
      setActionError(err.message)
    }
    refresh()
  }
  useEffect(() => { refresh() }, [refresh])

  // Date range + search first; the status chips count within that, then filter by status.
  const matched = useMemo(
    () =>
      bookings
        .filter((b) => {
        if (range.from && b.date < range.from) return false
        if (range.to && b.date > range.to) return false
        if (!search) return true
        return [b.name, b.patientName, b.phone, b.email].some((v) => v && v.toLowerCase().includes(search))
        })
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
    [bookings, range, search]
  )
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, matched.filter((b) => b.status === s).length])), [matched])
  const shown = useMemo(() => matched.filter((b) => statuses.includes(b.status)), [matched, statuses])

  const allOn = statuses.length === STATUSES.length
  const isDefault = sameSet(statuses, DEFAULT_STATUSES) && !range.from && !range.to && !query
  const quickOn = QUICK.find(([k]) => {
    const r = quickRange(k, today)
    return r.from === range.from && r.to === range.to
  })?.[0]
  // Tap a status to see only it; tap it again to go back to the default (all except cancelled).
  const pickStatus = (s) => setStatuses((cur) => (cur.length === 1 && cur[0] === s ? DEFAULT_STATUSES : [s]))
  const clearFilters = () => {
    setStatuses(DEFAULT_STATUSES)
    setRange({ from: '', to: '' })
    setQuery('')
    setSearch('')
  }

  // Per-row note after a cancellation email, and which (booking, status) emails already went out
  // so picking the same status again never sends a second email.
  const [emailNotes, setEmailNotes] = useState({})
  const emailed = useRef(new Set())
  const [toast, setToast] = useState(null)
  const closeToast = useCallback(() => setToast(null), [])

  const save = async (b, status) => {
    setActionError('')
    try {
      await updateBookingStatus(b.id, status) // save first; email only after it succeeded
      return true
    } catch (err) {
      setActionError(err.message)
      return false
    } finally {
      refresh()
    }
  }

  const setStatus = async (b, status) => {
    if (!(await save(b, status))) return
    if (status === 'confirmed') {
      setToast({ ok: true, text: 'Booking confirmed. Contact the patient to let them know.' })
      return
    }
    const key = `${b.id}:${status}`
    if (!EMAIL_ON.includes(status) || emailed.current.has(key)) return
    emailed.current.add(key)
    const ok = await notifyPatient(b, status)
    if (!ok) emailed.current.delete(key) // allow a retry by picking the status again
    setEmailNotes((n) => ({ ...n, [b.id]: ok }))
  }

  const remove = (b) => {
    if (window.confirm(`Delete ${b.patientName || b.name}'s booking? This can't be undone.`)) act(() => deleteBooking(b.id))
  }
  const block = async (e) => {
    e.preventDefault()
    if (!newBlock.date) return setBlockError('Pick a date to block.')
    setBlockError('')
    try {
      await addBlockedDate(newBlock.date, newBlock.reason.trim())
      setNewBlock({ date: '', reason: '' })
    } catch (err) {
      setBlockError(err.message)
    }
    refresh()
  }

  const emailNote = (b) =>
    b.id in emailNotes && (
      <p role="status" className={`mt-1.5 text-[12px] font-medium ${emailNotes[b.id] ? 'text-brand dark:text-sparkle' : 'text-red-700 dark:text-red-300'}`}>
        {emailNotes[b.id] ? 'Email sent to patient' : 'Couldn’t send the email — please text the patient.'}
      </p>
    )
  const who = (b) => (
    <>
      <p className="font-semibold text-navy dark:text-[#F4EFE6]">{b.patientName || b.name}</p>
      {b.patientName && <p className="text-[13px] text-muted dark:text-[#B4BCD0]">Booked by {b.name} ({b.relationship.toLowerCase()})</p>}
      <p className="text-[13px] font-semibold text-brand dark:text-sparkle">{visitLine(b)}</p>
      <p className="text-[13px] text-muted dark:text-[#B4BCD0]">{b.phone}</p>
      {b.email && <p className="break-all text-[13px] text-muted dark:text-[#B4BCD0]">{b.email}</p>}
    </>
  )

  return (
    <div className="min-h-screen bg-cream dark:bg-[#0A1430]">
      <header className="border-b border-line dark:border-[#26386A] bg-white dark:bg-[#111F42]">
        <div className="container-x flex h-[72px] items-center justify-between gap-2 sm:gap-3">
          <AdminLogo />
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden text-[14px] font-semibold text-muted dark:text-[#B4BCD0] md:inline">Booking dashboard</span>
            <ThemeToggle />
            {/* Icon only on small phones so the logo, theme toggle and sign out fit on one line */}
            <button onClick={onSignOut} aria-label="Sign out" className="btn-secondary h-11 w-11 !p-0 text-[14px] sm:h-auto sm:w-auto sm:!px-4 sm:!py-2">
              <SignOut className="h-5 w-5 sm:hidden" />
              <span className="hidden whitespace-nowrap sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container-x py-8 md:py-10">
        {actionError && (
          <p role="alert" className="mb-6 flex items-start justify-between gap-4 rounded-2xl bg-red-50 p-4 text-[14px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {actionError}
            <button onClick={() => setActionError('')} className="shrink-0 font-semibold underline">Dismiss</button>
          </p>
        )}

        <TodayCard bookings={bookings} today={today} />

        <section aria-labelledby="bk-h" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="bk-h" className="text-[26px] md:text-[30px]">Bookings</h2>
            <button onClick={() => downloadCsv(shown, today)} disabled={shown.length === 0} className="btn-secondary !px-4 !py-2.5 text-[14px] disabled:opacity-50">
              <Download className="h-5 w-5" /> Download CSV
            </button>
          </div>

          <div className="mt-5 space-y-4 rounded-3xl bg-white p-5 ring-1 ring-line dark:bg-[#111F42] dark:ring-[#26386A] md:p-6">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
              <button aria-pressed={allOn} onClick={() => setStatuses(STATUSES)} className={`${chip(allOn)} ${focusRing}`}>
                All <span className="opacity-70">{matched.length}</span>
              </button>
              {STATUSES.map((s) => {
                const on = !allOn && statuses.includes(s)
                return (
                  <button key={s} aria-pressed={on} onClick={() => pickStatus(s)} className={`${chip(on)} ${focusRing}`}>
                    {STATUS_LABEL[s]} <span className="opacity-70">{counts[s]}</span>
                  </button>
                )
              })}
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[140px] flex-1 sm:flex-none">
                  <label htmlFor="f-from" className="label">From</label>
                  <input id="f-from" type="date" className="field" value={range.from} max={range.to || undefined} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
                </div>
                <div className="min-w-[140px] flex-1 sm:flex-none">
                  <label htmlFor="f-to" className="label">To</label>
                  <input id="f-to" type="date" className="field" value={range.to} min={range.from || undefined} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Quick date ranges">
                  {QUICK.map(([k, l]) => (
                    <button key={k} aria-pressed={quickOn === k} onClick={() => setRange(quickOn === k ? { from: '', to: '' } : quickRange(k, today))} className={`${chip(quickOn === k)} ${focusRing}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="lg:w-[300px]">
                <label htmlFor="f-q" className="label">Search</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted dark:text-[#B4BCD0]" />
                  <input id="f-q" type="search" className="field !pl-11" placeholder="Name, phone or email" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 dark:border-[#26386A]">
              <p className="text-[14px] text-muted dark:text-[#B4BCD0]" role="status">
                Showing {shown.length} of {plural(bookings.length, 'booking')}
              </p>
              {!isDefault && (
                <button onClick={clearFilters} className={`rounded-full text-[14px] font-semibold text-brand hover:underline dark:text-sparkle ${focusRing}`}>
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="mt-5 rounded-3xl bg-white p-8 text-center text-[15px] text-muted ring-1 ring-line dark:bg-[#111F42] dark:text-[#B4BCD0] dark:ring-[#26386A]">
              {bookings.length === 0 ? 'No bookings yet.' : 'No bookings match these filters.'}
            </p>
          ) : (
            <>
              {/* Phones and tablets: one card per booking */}
              <ul className="mt-5 space-y-3 lg:hidden">
                {shown.map((b) => (
                  <li key={b.id} className="rounded-3xl bg-white p-5 ring-1 ring-line dark:bg-[#111F42] dark:ring-[#26386A]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy dark:text-[#F4EFE6]">{formatDate(b.date)} · <span className="whitespace-nowrap">{formatTime(b.time)}</span></p>
                        <p className="mt-0.5 text-[14px] text-ink dark:text-[#F4EFE6]">{b.service}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <StatusSelect b={b} onChange={setStatus} />
                        {emailNote(b)}
                      </div>
                    </div>
                    <div className="mt-4 text-[14px]">{who(b)}</div>
                    {b.notes && <p className="mt-3 whitespace-pre-line rounded-2xl bg-cream p-3 text-[14px] text-muted dark:bg-[#0A1430] dark:text-[#B4BCD0]">{b.notes}</p>}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <ContactButtons b={b} />
                      <button onClick={() => remove(b)} className="min-h-[44px] px-2 text-[13px] font-semibold text-red-700 hover:underline dark:text-red-300">Delete</button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop: table */}
              <div className="mt-5 hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-line dark:bg-[#111F42] dark:ring-[#26386A] lg:block">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b border-line dark:border-[#26386A] text-[12px] uppercase tracking-[0.08em] text-muted dark:text-[#B4BCD0]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">When</th>
                      <th className="px-5 py-3 font-semibold">Patient</th>
                      <th className="px-5 py-3 font-semibold">Service</th>
                      <th className="px-5 py-3 font-semibold">Notes</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold">Contact</th>
                      <th className="px-5 py-3"><span className="sr-only">Delete</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((b) => (
                      <tr key={b.id} className="border-b border-line dark:border-[#26386A] last:border-0 align-top">
                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="font-semibold text-navy dark:text-[#F4EFE6]">{formatDate(b.date)}</p>
                          <p className="text-muted dark:text-[#B4BCD0]">{formatTime(b.time)}</p>
                        </td>
                        <td className="px-5 py-4">{who(b)}</td>
                        <td className="px-5 py-4 text-ink dark:text-[#F4EFE6]">{b.service}</td>
                        <td className="max-w-[200px] whitespace-pre-line px-5 py-4 text-muted dark:text-[#B4BCD0]">{b.notes || '—'}</td>
                        <td className="px-5 py-4">
                          <StatusSelect b={b} onChange={setStatus} />
                          {emailNote(b)}
                        </td>
                        <td className="px-5 py-4"><ContactButtons b={b} /></td>
                        <td className="px-5 py-4 text-right">
                          <button onClick={() => remove(b)} className="text-[13px] font-semibold text-red-700 hover:underline dark:text-red-300">Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-[380px_1fr]">
          <form onSubmit={block} className="rounded-2xl bg-white dark:bg-[#111F42] p-6 ring-1 ring-line dark:ring-[#26386A]">
            <h2 className="font-sans text-[18px] font-bold text-navy dark:text-[#F4EFE6]">Block a day</h2>
            <p className="mt-1 text-[14px] text-muted dark:text-[#B4BCD0]">Holidays or days off. Patients won’t be able to book these.</p>
            <label htmlFor="bd" className="label mt-5">Date</label>
            <input id="bd" type="date" min={today} className="field" value={newBlock.date} onChange={(e) => { setNewBlock((n) => ({ ...n, date: e.target.value })); setBlockError('') }} />
            {blockError && <p className="mt-1.5 text-[13px] font-medium text-red-700 dark:text-red-300">{blockError}</p>}
            <label htmlFor="br" className="label mt-4">Reason (optional)</label>
            <input id="br" className="field" placeholder="Christmas Day" value={newBlock.reason} onChange={(e) => setNewBlock((n) => ({ ...n, reason: e.target.value }))} />
            <button className="btn-primary mt-5 w-full">Block this day</button>
          </form>
          <div className="rounded-2xl bg-white dark:bg-[#111F42] p-6 ring-1 ring-line dark:ring-[#26386A]">
            <h2 className="font-sans text-[18px] font-bold text-navy dark:text-[#F4EFE6]">Blocked days</h2>
            {blocked.length === 0 ? (
              <p className="mt-4 text-[14px] text-muted dark:text-[#B4BCD0]">No blocked days.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line dark:divide-[#26386A]">
                {blocked.map((d) => (
                  <li key={d.date} className="flex items-center justify-between py-3">
                    <span>
                      <span className="font-semibold text-navy dark:text-[#F4EFE6]">{formatDate(d.date, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                      {d.reason && <span className="ml-2 text-muted dark:text-[#B4BCD0]">· {d.reason}</span>}
                    </span>
                    <button onClick={() => act(() => removeBlockedDate(d.date))} className="text-[13px] font-semibold text-brand dark:text-sparkle hover:underline">
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <Toast toast={toast} onClose={closeToast} />
    </div>
  )
}


// "First visit · HMO: Maxicare" for a booking.
const visitLine = (b) =>
  [b.patientType === 'existing' ? 'Returning patient' : 'First visit', b.hmo ? `HMO: ${b.hmo}` : 'No HMO'].join(' · ')

export default function Admin() {
  const [signedIn, setSignedIn] = useState(null) // null = still checking
  useEffect(() => {
    let alive = true
    adminIsSignedIn()
      .catch(() => false)
      .then((ok) => alive && setSignedIn(ok))
    return () => { alive = false }
  }, [])
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
  if (signedIn === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream dark:bg-[#0A1430] text-[15px] text-muted dark:text-[#B4BCD0]" role="status">
        Checking…
      </div>
    )
  }
  if (!signedIn) return <SignIn onSignedIn={() => setSignedIn(true)} />
  return <Dashboard onSignOut={async () => { await adminSignOut(); setSignedIn(false) }} />
}
