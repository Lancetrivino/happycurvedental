// The clinic system at /admin: sign in, side menu and pages.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Logo, { LogoMark } from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import { Calendar, Cog, Home, Inbox, SignOut, Smile, TimeIcon, Users } from '../components/Icons'
import { supabase, unwrap } from '../lib/supabase'
import { errorText, getClinic, getPending, lockRecords } from './api'
import { AdminContext, Button, Loading, muted, Problem, ring, Toast, useAdmin, useLive } from './ui'
import BracesPage from './BracesPage'
import Dashboard from './Dashboard'
import PatientPage from './PatientPage'
import Patients from './Patients'
import Requests from './Requests'
import Schedule from './Schedule'
import Settings from './Settings'
import TimeClock from './TimeClock'

const IDLE_MS = 30 * 60_000 // sign out a shared front-desk computer after 30 quiet minutes
const signOut = async () => {
  await lockRecords().catch(() => {}) // medical records never stay open after signing out
  await supabase.auth.signOut({ scope: 'local' })
}

function SignIn() {
  const [v, setV] = useState({ email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!v.email.trim() || !v.password) return setProblem('Enter your email and password.')
    setBusy(true)
    setProblem('')
    const { error } = await supabase.auth.signInWithPassword({ email: v.email.trim(), password: v.password })
    if (!error) return // the page changes by itself
    setBusy(false)
    setProblem(error.status === 400 ? 'Wrong email or password.' : error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'Couldn’t sign in. Check your internet and try again.')
  }
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setProblem('') }
  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-cream px-5 dark:bg-[#0A1430]">
      <ThemeToggle className="absolute right-5 top-5 !h-11 !w-11" />
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-3xl border border-line bg-white p-8 dark:border-[#26386A] dark:bg-[#111F42]">
        <Logo />
        <h1 className="mt-8 text-[30px]">Staff sign in</h1>
        <p className={`mt-2 text-[14px] ${muted}`}>For clinic staff only.</p>
        <label htmlFor="em" className="label mt-6">Email</label>
        <input id="em" type="email" autoComplete="username" className="field" value={v.email} onChange={set('email')} />
        <label htmlFor="pw" className="label mt-4">Password</label>
        <input id="pw" type="password" autoComplete="current-password" className="field" value={v.password} onChange={set('password')} />
        {problem && <div className="mt-4"><Problem>{problem}</Problem></div>}
        <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  )
}

const MENU = [
  ['', 'Dashboard', Home],
  ['requests', 'Requests', Inbox],
  ['schedule', 'Schedule', Calendar],
  ['patients', 'Patients', Users],
  ['braces', 'Braces', Smile],
  ['time', 'Time clock', TimeIcon],
  ['settings', 'Settings', Cog],
]

function Shell() {
  const { me, pending } = useAdmin()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  const count = pending.data?.length ?? 0
  const waiting = count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sparkle px-1.5 text-[12px] font-bold text-navy">{count}<span className="sr-only"> waiting</span></span>
  return (
    <div className="min-h-dvh lg:pl-[232px]">
      <a href="#main" className="sr-only z-50 rounded-xl bg-white px-4 py-3 font-semibold text-navy focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>

      {/* Desktop side menu */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[232px] flex-col bg-navy px-3 py-5 text-white dark:bg-[#0D1A3B] dark:ring-1 dark:ring-[#26386A] lg:flex">
        <div className="px-3"><Logo light to="/admin" label="The Happy Curve Dental Clinic, admin" /></div>
        <nav aria-label="Admin" className="mt-9 space-y-1">
          {MENU.map(([to, label, Icon]) => (
            <NavLink key={label} to={to ? `/admin/${to}` : '/admin'} end={!to}
              className={({ isActive }) => `relative flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sparkle ${isActive ? 'bg-white/[0.12] text-white before:absolute before:-left-3 before:h-6 before:w-1 before:rounded-r-full before:bg-sparkle' : 'text-white/75 hover:bg-white/[0.07] hover:text-white'}`}>
              <Icon className="h-5 w-5" />{label}{label === 'Requests' && <span className="ml-auto">{waiting}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-3">
          <p className="truncate text-[14px] font-semibold">{me.full_name}</p>
          <p className="text-[13px] capitalize text-white/70">{me.role}</p>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={signOut} className="flex min-h-[44px] items-center gap-2 rounded-xl pr-3 text-[14px] font-semibold text-white/80 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sparkle"><SignOut /> Sign out</button>
            <ThemeToggle className="ml-auto !h-10 !w-10 !border-white/25 !text-white hover:!bg-white/10" />
          </div>
        </div>
      </aside>

      {/* Phone and tablet: logo on top, menu at the bottom */}
      <header className="sticky top-0 z-20 flex h-16 items-center gap-1 border-b border-line bg-white px-4 dark:border-[#26386A] dark:bg-[#111F42] lg:hidden">
        <Link to="/admin" aria-label="Dashboard" className="mr-auto flex min-w-0 items-center gap-2.5 font-display text-[19px] font-black lowercase text-navy dark:text-[#F4EFE6]"><LogoMark className="h-9 w-9 shrink-0" /><span className="hidden truncate min-[430px]:block">happy curve</span></Link>
        <NavLink to="/admin/time" aria-label="Time clock" className={({ isActive }) => `grid h-11 w-11 place-items-center rounded-full ${ring} ${isActive ? 'bg-ice text-navy dark:bg-[#14295A] dark:text-[#F4EFE6]' : muted}`}><TimeIcon /></NavLink>
        <NavLink to="/admin/settings" aria-label="Settings" className={({ isActive }) => `grid h-11 w-11 place-items-center rounded-full ${ring} ${isActive ? 'bg-ice text-navy dark:bg-[#14295A] dark:text-[#F4EFE6]' : muted}`}><Cog /></NavLink>
        <ThemeToggle className="!h-11 !w-11 !border-0" />
        <button type="button" onClick={signOut} aria-label="Sign out" className={`grid h-11 w-11 place-items-center rounded-full ${muted} ${ring}`}><SignOut /></button>
      </header>
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] dark:border-[#26386A] dark:bg-[#111F42] lg:hidden">
        {MENU.slice(0, 5).map(([to, label, Icon]) => (
          <NavLink key={label} to={to ? `/admin/${to}` : '/admin'} end={!to}
            className={({ isActive }) => `relative flex h-16 flex-col items-center justify-center gap-1 text-[11.5px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${isActive ? 'text-navy before:absolute before:top-0 before:h-[3px] before:w-10 before:rounded-b-full before:bg-sparkle dark:text-[#F4EFE6]' : muted}`}>
            <Icon className="h-[22px] w-[22px]" />{label}{label === 'Requests' && <span className="absolute left-1/2 top-1.5 ml-1.5">{waiting}</span>}
          </NavLink>
        ))}
      </nav>

      <main id="main" className="mx-auto max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-9 lg:pb-14 lg:pt-9">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="requests" element={<Requests />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="patients" element={<Patients />} />
          <Route path="patients/:id" element={<PatientPage />} />
          <Route path="braces" element={<BracesPage />} />
          <Route path="time" element={<TimeClock />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function Signed({ me }) {
  const clinic = useLive(getClinic, 'clinic')
  const branch = clinic.data?.branchId
  const pending = useLive(async () => (branch ? getPending(branch) : undefined), `pending ${branch}`, 20_000)
  const [toast, setToast] = useState(null)
  const closeToast = useCallback(() => setToast(null), [])
  const value = useMemo(
    () => ({
      dentists: (clinic.data?.dentists ?? []).filter((d) => d.active),
      dentistName: (id) => clinic.data?.dentists.find((d) => d.id === id)?.name ?? 'That dentist',
      me, isDentist: me.role !== 'receptionist', clinic: clinic.data, reloadClinic: clinic.reload, pending, toast: (text, undo) => setToast({ text, undo }),
    }),
    [me, clinic.data, clinic.reload, pending]
  )
  if (!clinic.data) {
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 pt-20">
        {clinic.error ? <><Problem>{errorText(clinic.error)}</Problem><Button look="secondary" onClick={clinic.reload}>Try again</Button></> : <Loading />}
      </div>
    )
  }
  return (
    <AdminContext.Provider value={value}>
      <Shell />
      <Toast toast={toast} onClose={closeToast} />
    </AdminContext.Provider>
  )
}

export default function AdminApp() {
  const [session, setSession] = useState() // undefined = still checking
  const uid = session?.user.id
  const staff = useLive(
    async () => (uid ? unwrap(await supabase.from('staff').select('user_id,role,full_name,is_active').eq('user_id', uid).maybeSingle()) : null),
    `staff ${uid}`
  )

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' })
    const title = document.title
    document.head.appendChild(meta)
    document.title = 'Admin | The Happy Curve Dental Clinic'
    return () => { meta.remove(); document.title = title }
  }, [])

  useEffect(() => {
    if (!uid) return undefined
    let last = Date.now()
    const touch = () => { last = Date.now() }
    const events = ['pointerdown', 'keydown', 'scroll']
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }))
    const t = setInterval(() => { if (Date.now() - last > IDLE_MS) signOut() }, 30_000)
    return () => { events.forEach((e) => window.removeEventListener(e, touch)); clearInterval(t) }
  }, [uid])

  if (session === null) return <SignIn />
  if (staff.error) {
    return <div className="mx-auto max-w-md space-y-4 p-6 pt-20"><Problem>{errorText(staff.error)}</Problem><Button look="secondary" onClick={staff.reload}>Try again</Button></div>
  }
  if (session === undefined || staff.data === undefined) return <div className="mx-auto max-w-md p-6 pt-20"><Loading /></div>
  if (!staff.data?.is_active) {
    return (
      <main className="mx-auto max-w-md p-6 pt-20">
        <h1 className="text-[28px] leading-tight">This login isn’t on the staff list</h1>
        <p className={`mb-6 mt-3 ${muted}`}>Ask the dentist to add {session.user.email} in Settings, under Staff.</p>
        <Button onClick={signOut}>Sign out</Button>
      </main>
    )
  }
  return <Signed key={uid} me={staff.data} />
}
