// Braces: start a contract, record a visit, change the next date, edit or close the contract.
import { useState } from 'react'
import { formatDate, formatTime } from '../lib/slots'
import { addBooking, bracesVisit, dayOf, editBraces, setNextAdjustment, startBraces } from './api'
import { Amount, LONG, minus, nextMonth, PayFields, payArgs, payProblem, payStart, peso, toAmount, useSave } from './money'
import { Button, Field, muted, Note, Problem, Sheet, strong, useAdmin } from './ui'

export const VISIT = {
  scheduled: { label: 'Due', dot: 'bg-brand dark:bg-[#A9C6F5]', badge: 'bg-[#DCE7FB] text-[#1F4AA8] dark:bg-[#24407F] dark:text-[#A9C6F5]' },
  came_in: { label: 'Came in', dot: 'bg-emerald-600 dark:bg-emerald-400', badge: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200' },
  pay_later: { label: 'Pay later', dot: 'bg-[#C98A1B]', badge: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200' },
  missed: { label: 'Missed', dot: 'bg-[#DC2F45]', badge: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' },
}
export const VisitBadge = ({ status }) => <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold ${VISIT[status].badge}`}>{VISIT[status].label}</span>

export function StartBraces({ patient, onClose, onDone }) {
  const { toast } = useAdmin()
  const today = dayOf()
  const [v, setV] = useState({ total: '', monthly: '', start: today, next: nextMonth(today), note: '', ...payStart() })
  const s = useSave()
  const set = (p) => { setV((x) => ({ ...x, ...p, ...('start' in p && p.start ? { next: nextMonth(p.start), day: p.start } : {}) })); s.setProblem('') }
  const total = toAmount(v.total), monthly = toAmount(v.monthly), down = toAmount(v.pay)
  const months = total > 0 && monthly > 0 && down >= 0 && total > down ? Math.ceil(minus(total, down) / monthly) : 0
  const check = () => {
    if (!(total > 0)) return 'Enter the total braces fee.'
    if (Number.isNaN(monthly) || monthly > total) return 'Check the monthly payment.'
    if (!v.start || v.start > today) return 'Choose the day the braces were put on. It can’t be in the future.'
    if (!v.next || v.next <= v.start) return 'The first adjustment must be after the braces were put on.'
    return payProblem(v, total)
  }
  return (
    <Sheet title="Start braces contract" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(check, async (key) => {
        await startBraces({ p_patient: patient, p_key: key, p_total: total, p_monthly: monthly, p_start: v.start, p_next: v.next, p_note: v.note, p_pay: down, ...payArgs(v) })
        toast('Braces contract started.'); onDone()
      }) }}>
        <div className="grid grid-cols-2 gap-3"><Amount label="Total fee" value={v.total} onChange={(x) => set({ total: x })} /><Amount label="Monthly payment" value={v.monthly} onChange={(x) => set({ monthly: x })} /></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Braces put on" type="date" max={today} value={v.start} onChange={(e) => set({ start: e.target.value })} /><Field label="First adjustment" type="date" min={v.start} value={v.next} onChange={(e) => set({ next: e.target.value })} /></div>
        <PayFields v={v} set={set} label="Downpayment" hint="optional" />
        <Field label="Note" hint="optional" maxLength={200} placeholder="e.g. Metal braces, 2 years" value={v.note} onChange={(e) => set({ note: e.target.value })} />
        {months > 0 && <p className={`rounded-xl bg-cream px-4 py-3 text-[14px] dark:bg-[#0A1430] ${strong}`}>{peso(minus(total, down))} left after the downpayment. That’s about <strong>{months} month{months > 1 && 's'}</strong> at {peso(monthly)}.</p>}
        <p className={`text-[13px] ${muted}`}>For a patient who already has braces, enter the real start date and put what they’ve paid so far as the downpayment.</p>
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Start contract</Button>
      </form>
    </Sheet>
  )
}

/** b: { id, name, patient_id, monthly, balance } */
export function BracesVisit({ b, onClose, onDone }) {
  const { toast, clinic } = useAdmin()
  const today = dayOf()
  const [v, setV] = useState({ came: today, ...payStart(), pay: String(Math.min(b.monthly, b.balance) || ''), next: b.balance > 0 ? nextMonth(today) : '', time: '' })
  const s = useSave()
  const set = (p) => { setV((x) => ({ ...x, ...p, ...('came' in p && p.came ? { day: p.came, next: x.next && nextMonth(p.came) } : {}) })); s.setProblem('') }
  const amount = toAmount(v.pay)
  const check = () => {
    if (!v.came || v.came > today) return 'Choose the day they came. It can’t be in the future.'
    if (v.next && v.next <= v.came) return 'The next adjustment must be after this visit.'
    return payProblem(v, b.balance)
  }
  async function run(key) {
    await bracesVisit({ p_contract: b.id, p_key: key, p_pay: amount, p_next: v.next || null, ...payArgs(v), p_day: v.came })
    let extra = v.next ? ` Next adjustment: ${formatDate(v.next)}.` : ''
    const service = clinic.services.find((x) => x.is_braces)
    if (v.next && v.time && service) {
      try {
        await addBooking(clinic.branchId, { source: 'phone', date: v.next, time: v.time, service: service.id, patient: b.patient_id, first: '', last: '', phone: '', consent: true }, false)
        extra = ` ${formatDate(v.next)}, ${formatTime(v.time)} is on the schedule.`
      } catch (e) { extra += ['slot_busy', 'dentist_busy', 'dentist_off'].includes(e.message) ? ' That time is taken, so please book it from the Schedule.' : ' The time wasn’t booked, so please add it from the Schedule.' }
    }
    toast(`Visit saved.${extra}`)
    onDone()
  }
  return (
    <Sheet title="Record braces visit" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(check, run) }}>
        <div className="border-b border-line pb-4 dark:border-[#26386A]"><p className={`text-[17px] font-bold ${strong}`}>{b.name}</p><p className={`mt-0.5 text-[14px] ${muted}`}>{peso(b.balance)} left{b.monthly > 0 && `, ${peso(b.monthly)} a month`}</p></div>
        <Field label="Day they came" type="date" max={today} value={v.came} onChange={(e) => set({ came: e.target.value })} />
        {b.balance > 0 ? <><PayFields v={{ ...v, day: v.came }} set={(p) => set('day' in p ? { came: p.day } : p)} max={b.balance} />{amount === 0 && <Note>No payment today. This visit will be marked “Pay later”.</Note>}</> : <Note>These braces are fully paid.</Note>}
        <div>
          <div className="grid grid-cols-2 gap-3"><Field label="Next adjustment" type="date" min={v.came} value={v.next} onChange={(e) => set({ next: e.target.value })} /><Field label="Time" hint="optional" type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} /></div>
          <p className={`mt-2 text-[13px] ${muted}`}>Add a time to put it on the schedule too. Leave the date empty if this was the last visit.</p>
        </div>
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Save visit</Button>
      </form>
    </Sheet>
  )
}

export function MoveAdjustment({ b, onClose, onDone }) {
  const { toast } = useAdmin()
  const [date, setDate] = useState('')
  const s = useSave()
  return (
    <Sheet title="Change adjustment date" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => (date && date >= dayOf() ? '' : 'Choose today or a later date.'), async () => { await setNextAdjustment(b.id, date); toast(`${b.name}: next adjustment on ${formatDate(date)}.`); onDone() }) }}>
        <p className="text-[15px]"><strong className={strong}>{b.name}</strong>{b.due && ` was due on ${formatDate(b.due, LONG)}.`}</p>
        <Field label="New date" type="date" min={dayOf()} value={date} onChange={(e) => { setDate(e.target.value); s.setProblem('') }} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Save date</Button>
      </form>
    </Sheet>
  )
}

/** Dentist only */
export function EditBraces({ c, onClose, onDone }) {
  const { toast } = useAdmin()
  const [v, setV] = useState({ total: String(c.total_fee), monthly: String(c.monthly_fee), note: c.note ?? '' })
  const s = useSave()
  const set = (p) => { setV({ ...v, ...p }); s.setProblem('') }
  const total = toAmount(v.total), monthly = toAmount(v.monthly)
  const check = () => (!(total > 0) || Number.isNaN(monthly) || monthly > total ? 'Check the amounts.' : total < c.paid ? `They’ve already paid ${peso(c.paid)}, so the total can’t be lower than that.` : '')
  const run = (status, text) => s.save(check, async () => { await editBraces(c.id, total, monthly, v.note, status); toast(text); onDone() })
  return (
    <Sheet title="Braces contract" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); run('active', 'Contract saved.') }}>
        <div className="grid grid-cols-2 gap-3"><Amount label="Total fee" value={v.total} onChange={(x) => set({ total: x })} /><Amount label="Monthly payment" value={v.monthly} onChange={(x) => set({ monthly: x })} /></div>
        <Field label="Note" hint="optional" maxLength={200} value={v.note} onChange={(e) => set({ note: e.target.value })} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Save contract</Button>
        <div className="space-y-2 border-t border-line pt-5 dark:border-[#26386A]">
          <p className={`text-[14px] ${muted}`}>Closing a contract removes its next adjustment. You can’t reopen it.</p>
          <Button look="secondary" className="w-full" disabled={s.busy} onClick={() => { if (window.confirm(c.balance > 0 ? `Braces finished? ${peso(c.balance)} is still unpaid and will stay in the balance.` : 'Braces finished?')) run('completed', 'Braces finished.') }}>Braces finished</Button>
          <Button look="quiet" className="w-full !text-red-700 dark:!text-red-300" disabled={s.busy} onClick={() => { if (window.confirm(`Cancel this contract? The remaining ${peso(c.balance)} will no longer be owed. Payments stay in the history.`)) run('cancelled', 'Contract cancelled.') }}>Cancel contract</Button>
        </div>
      </form>
    </Sheet>
  )
}
