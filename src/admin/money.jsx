// Peso amounts and the payment fields shared by every money form.
import { useState } from 'react'
import { formatDate, fromDateKey, toDateKey } from '../lib/slots'
import { dayOf, errorText } from './api'
import { Button, Field, muted, Problem, ring, Sheet, useAdmin } from './ui'

export const peso = (n) => `${n < 0 ? '-' : ''}₱${Math.abs(Number(n)).toLocaleString('en-PH', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
export const METHODS = { cash: 'Cash', gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank transfer', card: 'Card', hmo: 'HMO' }
export const LONG = { month: 'long', day: 'numeric', year: 'numeric' }
export const SHORT = { month: 'short', day: 'numeric', year: 'numeric' }

/** Same day next month; the 31st becomes the last day of a shorter month. */
export function nextMonth(day, months = 1) {
  const d = fromDateKey(day)
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate()
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last)))
}
/** '1,500.50' -> 1500.5; '' -> 0; anything else -> NaN */
export const toAmount = (s) => {
  const x = String(s).replace(/[,\s₱]/g, '')
  return x === '' ? 0 : /^\d+(\.\d{1,2})?$/.test(x) ? Number(x) : NaN
}
const cents = (n) => Math.round(n * 100)
export const minus = (a, b) => (cents(a) - cents(b)) / 100

export const picked = (on) => `rounded-xl ring-inset transition-colors ${ring} ${on ? 'bg-ice ring-2 ring-brand dark:bg-[#14295A] dark:ring-sparkle' : 'ring-1 ring-line hover:bg-cream dark:ring-[#3A4F88] dark:hover:bg-[#14295A]/60'}`

export const Amount = ({ label, hint, value, onChange, className }) => (
  <Field label={label} hint={hint} className={className}>
    {(id) => <div className="relative"><span aria-hidden="true" className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] ${muted}`}>₱</span><input id={id} inputMode="decimal" autoComplete="off" className="field !pl-9 tabular-nums" placeholder="0" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))} /></div>}
  </Field>
)

/** v: { pay, method, ref, day }. Method, reference and date appear once an amount is typed. */
export function PayFields({ v, set, label = 'Amount paid', hint, max }) {
  const amount = toAmount(v.pay)
  return (
    <div className="space-y-4">
      <div>
        <Amount label={label} hint={hint} value={v.pay} onChange={(pay) => set({ pay })} />
        {max > 0 && amount !== max && <button type="button" onClick={() => set({ pay: String(max) })} className={`mt-1 min-h-[40px] rounded text-[14px] font-semibold text-brand hover:underline dark:text-sparkle ${ring}`}>Full balance, {peso(max)}</button>}
      </div>
      {amount > 0 && (
        <>
          <fieldset>
            <legend className="label">Paid with</legend>
            <div className="grid grid-cols-3 gap-2">{Object.entries(METHODS).map(([k, l]) => <button key={k} type="button" aria-pressed={v.method === k} onClick={() => set({ method: k })} className={`min-h-[46px] px-1 text-[14px] font-semibold ${picked(v.method === k)}`}>{l}</button>)}</div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            {v.method !== 'cash' && <Field label="Reference no." hint="optional" maxLength={60} value={v.ref} onChange={(e) => set({ ref: e.target.value })} />}
            <Field label="Date paid" type="date" max={dayOf()} value={v.day} onChange={(e) => set({ day: e.target.value })} />
          </div>
        </>
      )}
    </div>
  )
}
export const payStart = () => ({ pay: '', method: 'cash', ref: '', day: dayOf() })
/** A problem to show, or '' */
export function payProblem(v, max, needed) {
  const n = toAmount(v.pay)
  if (Number.isNaN(n)) return 'Enter the amount as a number, like 1500 or 1500.50.'
  if (needed && n <= 0) return 'Enter the amount paid.'
  if (n > max) return `That’s more than the ${peso(max)} left to pay.`
  if (n > 0 && (!v.day || v.day > dayOf())) return 'Choose today or an earlier date.'
  return ''
}
export const payArgs = (v) => { const n = toAmount(v.pay); return { p_method: n > 0 ? v.method : null, p_ref: v.method === 'cash' ? null : v.ref, p_day: v.day } }

/** Saves once: the same key is sent again if the connection drops, and the database ignores repeats. */
export function useSave() {
  const [key] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const save = async (check, run) => {
    const p = check()
    setProblem(p)
    if (p) return
    setBusy(true)
    try { await run(key) } catch (e) { setProblem(errorText(e)); setBusy(false) }
  }
  return { busy, problem, setProblem, save }
}

/** Void a payment or a fee. It stays in the list, crossed out, with the reason. */
export function VoidSheet({ title, about, run, onClose, onDone }) {
  const { toast } = useAdmin()
  const [reason, setReason] = useState('')
  const s = useSave()
  return (
    <Sheet title={title} onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => (reason.trim() ? '' : 'Write why, so everyone knows later.'), async () => { await run(reason); toast('Voided.'); onDone() }) }}>
        <p className="text-[15px] font-semibold">{about}</p>
        <p className={`text-[14px] leading-relaxed ${muted}`}>It will no longer count, but it stays in the history crossed out, with your name and reason.</p>
        <Field label="Why?" maxLength={200} placeholder="e.g. Wrong amount" value={reason} onChange={(e) => { setReason(e.target.value); s.setProblem('') }} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" look="danger" className="w-full" busy={s.busy}>Void it</Button>
      </form>
    </Sheet>
  )
}
export const dateText = (iso, opts = SHORT) => formatDate(dayOf(iso), opts)
