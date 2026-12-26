// Medical records stay locked until the dentist enters the PIN. The database enforces this:
// while locked it refuses to return anything, so records are never in the browser.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Lock } from '../components/Icons'
import { errorText, getClinical, keepOpen, lockRecords, setPin, unlock } from './api'
import { Button, Field, Loading, muted, panel, Problem } from './ui'

const PIN = { type: 'password', inputMode: 'numeric', maxLength: 6, autoComplete: 'off' }
const LOCKED = ['pin_needed', 'pin_not_set']

/** state: loading | pin_needed | pin_not_set | open | error. Drafts survive a lock, so typing is never lost. */
export function useClinical(patientId, active) {
  const [s, setS] = useState({ state: 'loading' })
  const drafts = useRef({})
  const until = useRef(0)
  const lock = useCallback(() => { until.current = 0; setS({ state: 'pin_needed' }) }, [])
  const reload = useCallback(async () => {
    try {
      const data = await getClinical(patientId)
      until.current = +new Date(data.until)
      setS({ state: 'open', data })
    } catch (e) {
      until.current = 0
      setS(LOCKED.includes(e.message) ? { state: e.message } : { state: 'error', error: errorText(e) })
    }
  }, [patientId])
  useEffect(() => { if (active) reload() }, [active, reload])

  // Lock after 15 quiet minutes; stay open while the dentist is working.
  const open = s.state === 'open'
  useEffect(() => {
    if (!open) return undefined
    let asked = Date.now()
    const busy = () => {
      if (Date.now() - asked < 120_000) return
      asked = Date.now()
      keepOpen().then((t) => (t ? (until.current = +new Date(t)) : lock())).catch(() => {})
    }
    const events = ['pointerdown', 'keydown']
    events.forEach((e) => window.addEventListener(e, busy, { passive: true }))
    const timer = setInterval(() => { if (Date.now() >= until.current) lock() }, 5000)
    return () => { events.forEach((e) => window.removeEventListener(e, busy)); clearInterval(timer) }
  }, [open, lock])

  return { ...s, reload, drafts: drafts.current, lockNow: async () => { lock(); await lockRecords().catch(() => {}) }, lost: (e) => { if (LOCKED.includes(e.message)) lock() } }
}

/** Create a PIN, or change it (needs the current one). */
export function PinForm({ change, onDone }) {
  const [v, setV] = useState({ now: '', pin: '', again: '' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value.replace(/\D/g, '') }); setProblem('') }
  async function submit(e) {
    e.preventDefault()
    if (change && !v.now) return setProblem('Enter your current PIN.')
    if (!/^\d{4,6}$/.test(v.pin)) return setProblem('The PIN must be 4 to 6 numbers.')
    if (v.pin !== v.again) return setProblem('The two PINs don’t match.')
    setBusy(true)
    try {
      if (!(await setPin(v.pin, change ? v.now : null))) { setProblem('That isn’t your current PIN.'); setBusy(false); return }
      const { pin } = v
      setV({ now: '', pin: '', again: '' })
      await onDone(pin)
    } catch (err) { setProblem(errorText(err)) }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {change && <Field label="Current PIN" {...PIN} value={v.now} onChange={set('now')} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="New PIN" {...PIN} value={v.pin} onChange={set('pin')} />
        <Field label="Repeat PIN" {...PIN} value={v.again} onChange={set('again')} />
      </div>
      <Problem>{problem}</Problem>
      <Button type="submit" className="w-full" busy={busy}>{change ? 'Change PIN' : 'Create PIN'}</Button>
    </form>
  )
}

function Unlock({ onOpen }) {
  const [pin, setPinValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (!pin) return setProblem('Enter your PIN.')
    setBusy(true)
    try {
      if (await unlock(pin)) return await onOpen()
      setProblem('Wrong PIN. After 5 wrong tries, records lock for 15 minutes.')
    } catch (err) { setProblem(errorText(err)) }
    setPinValue('')
    setBusy(false)
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="PIN" {...PIN} autoFocus className="[&_input]:text-center [&_input]:text-[22px] [&_input]:tracking-[0.4em]" value={pin} onChange={(e) => { setPinValue(e.target.value.replace(/\D/g, '')); setProblem('') }} />
      <Problem>{problem}</Problem>
      <Button type="submit" className="w-full" busy={busy}>Open records</Button>
    </form>
  )
}

/** Shows children only while the records are open. */
export function Gate({ c, children }) {
  if (c.state === 'open') return children(c.data)
  if (c.state === 'loading') return <Loading className="h-72" />
  if (c.state === 'error') return <div className="space-y-4"><Problem>{c.error}</Problem><Button look="secondary" onClick={c.reload}>Try again</Button></div>
  const first = c.state === 'pin_not_set'
  return (
    <section className={`${panel} mx-auto max-w-sm p-6 sm:p-8`}>
      <Lock className="h-7 w-7 text-brand dark:text-sparkle" />
      <h2 className="mt-4 text-[24px] leading-tight">{first ? 'Create your PIN' : 'Records are locked'}</h2>
      <p className={`mb-5 mt-2 text-[14px] leading-relaxed ${muted}`}>
        {first ? 'You’ll use this PIN to open medical records. Don’t share it, and choose one that isn’t easy to guess.' : 'Enter your PIN to open this patient’s records. They lock again after 15 quiet minutes.'}
      </p>
      {first ? <PinForm onDone={async (pin) => { await unlock(pin); await c.reload() }} /> : <Unlock onOpen={c.reload} />}
    </section>
  )
}
