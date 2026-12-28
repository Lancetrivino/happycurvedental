import { useState } from 'react'
import { Plus } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { addFee, addPayment, errorText, getAccount, voidFee, voidPayment } from './api'
import { BracesVisit, EditBraces, MoveAdjustment, StartBraces, VisitBadge } from './braces'
import { Amount, dateText, LONG, METHODS, minus, PayFields, payArgs, payProblem, payStart, peso, SHORT, toAmount, useSave, VoidSheet } from './money'
import { Button, Field, Loading, muted, panel, Problem, ring, Sheet, strong, useAdmin, useLive } from './ui'

function FeeSheet({ patient, onClose, onDone }) {
  const { clinic, toast } = useAdmin()
  const [v, setV] = useState({ service: '', description: '', price: '', discount: '', why: '', ...payStart() })
  const s = useSave()
  const set = (p) => { setV((x) => ({ ...x, ...p })); s.setProblem('') }
  const price = toAmount(v.price), discount = toAmount(v.discount)
  const total = price > 0 && discount >= 0 && discount <= price ? minus(price, discount) : 0
  const pickService = (id) => {
    const x = clinic.services.find((y) => y.id === id)
    set({ service: id, description: x ? x.name : v.description, price: x?.price_from ? String(Number(x.price_from)) : v.price })
  }
  const check = () => {
    if (!v.description.trim()) return 'Say what the fee is for.'
    if (!(price > 0)) return 'Enter the price.'
    if (Number.isNaN(discount) || discount > price) return 'The discount can’t be more than the price.'
    return payProblem(v, total)
  }
  const quick = `min-h-[40px] rounded text-[14px] font-semibold text-brand hover:underline dark:text-sparkle ${ring}`
  return (
    <Sheet title="Add treatment fee" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(check, async (key) => {
        await addFee({ p_patient: patient, p_key: key, p_service: v.service || null, p_description: v.description, p_price: price, p_discount: discount, p_discount_reason: v.why, p_pay: toAmount(v.pay), ...payArgs(v) })
        toast('Treatment fee added.'); onDone()
      }) }}>
        <Field label="Service">{(id) => <select id={id} className="field" value={v.service} onChange={(e) => pickService(e.target.value)}><option value="">Other</option>{clinic.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>
        <Field label="What is it for?" maxLength={200} placeholder="e.g. Tooth filling, 16 and 17" value={v.description} onChange={(e) => set({ description: e.target.value })} />
        <div>
          <div className="grid grid-cols-2 gap-3"><Amount label="Price" value={v.price} onChange={(x) => set({ price: x })} /><Amount label="Discount" hint="optional" value={v.discount} onChange={(x) => set({ discount: x })} /></div>
          {price > 0 && <button type="button" className={`mt-1 ${quick}`} onClick={() => set({ discount: String(Math.round(price * 20) / 100), why: 'Senior or PWD, 20%' })}>Senior or PWD, 20% off</button>}
        </div>
        {discount > 0 && <Field label="Reason for the discount" maxLength={100} value={v.why} onChange={(e) => set({ why: e.target.value })} />}
        <div className={`flex items-baseline justify-between rounded-xl bg-cream px-4 py-3 dark:bg-[#0A1430] ${strong}`}><span className="text-[14px] font-semibold">To pay</span><span className="font-display text-[22px] font-extrabold tabular-nums">{peso(total)}</span></div>
        <PayFields v={v} set={set} label="Paid today" hint="optional" max={total} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Add fee</Button>
      </form>
    </Sheet>
  )
}

/** target: { bill } or { contract }, with title and balance */
function PaySheet({ patient, target, onClose, onDone }) {
  const { toast } = useAdmin()
  const [v, setV] = useState({ ...payStart(), pay: target.suggest ? String(target.suggest) : '' })
  const s = useSave()
  return (
    <Sheet title="Record payment" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => payProblem(v, target.balance, true), async (key) => {
        await addPayment({ p_patient: patient, p_key: key, p_bill: target.bill ?? null, p_contract: target.contract ?? null, p_amount: toAmount(v.pay), ...payArgs(v) })
        toast(`${peso(toAmount(v.pay))} recorded.`); onDone()
      }) }}>
        <div className="border-b border-line pb-4 dark:border-[#26386A]"><p className={`text-[17px] font-bold ${strong}`}>{target.title}</p><p className={`mt-0.5 text-[14px] ${muted}`}>{peso(target.balance)} left to pay</p></div>
        <PayFields v={v} set={(p) => { setV({ ...v, ...p }); s.setProblem('') }} max={target.balance} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Record payment</Button>
      </form>
    </Sheet>
  )
}

const Figure = ({ label, children, className = strong }) => <div><dt className={`text-[13px] ${muted}`}>{label}</dt><dd className={`mt-0.5 font-display text-[20px] font-extrabold tabular-nums ${className}`}>{children}</dd></div>

function Braces({ c, name, patient, open }) {
  const { isDentist } = useAdmin()
  const active = c.status === 'active'
  const next = c.visits.find((v) => ['scheduled', 'missed'].includes(v.status))
  const b = { id: c.id, name, patient_id: patient, monthly: Number(c.monthly_fee), balance: Number(c.balance), due: next?.due }
  const percent = Math.min(100, Math.round((c.paid / c.total_fee) * 100))
  return (
    <article className={`${panel} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="text-[18px]">{active ? 'Braces' : c.status === 'completed' ? 'Braces, finished' : 'Braces, cancelled'}</h3><p className={`text-[14px] ${muted}`}>Put on {formatDate(c.start_date, LONG)}{c.note && `. ${c.note}`}</p></div>
        {active && isDentist && <Button look="quiet" onClick={() => open('edit', { c })}>Edit contract</Button>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4"><Figure label="Total fee">{peso(c.total_fee)}</Figure><Figure label="Paid">{peso(c.paid)}</Figure><Figure label="Balance" className={c.balance > 0 ? 'text-[#94641C] dark:text-sparkle' : strong}>{peso(c.balance)}</Figure><Figure label="Monthly">{peso(c.monthly_fee)}</Figure></dl>
      <div role="img" aria-label={`${percent}% paid`} className="mt-4 h-2 overflow-hidden rounded-full bg-ice dark:bg-[#0A1430]"><div className="h-full rounded-full bg-brand dark:bg-[#6E97EA]" style={{ width: `${percent}%` }} /></div>
      {active && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 dark:border-[#26386A]">
          <p className="flex flex-wrap items-center gap-2.5 text-[15px]">{next ? <><span><span className={muted}>Next adjustment </span><strong className={strong}>{formatDate(next.due, LONG)}</strong></span>{next.status === 'missed' && <VisitBadge status="missed" />}</> : <span className={muted}>No next adjustment set.</span>}</p>
          <div className="flex flex-wrap gap-2"><Button look="secondary" onClick={() => open('move', { b })}>Change date</Button>{b.balance > 0 && <Button look="secondary" onClick={() => open('pay', { target: { contract: c.id, title: 'Braces', balance: b.balance, suggest: Math.min(b.monthly, b.balance) } })}>Payment only</Button>}<Button onClick={() => open('visit', { b })}>Record visit</Button></div>
        </div>
      )}
      {!active && c.balance > 0 && <Button className="mt-4" onClick={() => open('pay', { target: { contract: c.id, title: 'Braces', balance: b.balance } })}>Record payment</Button>}
      {c.visits.some((v) => v.came_on) && (
        <details className="mt-3"><summary className={`min-h-[44px] cursor-pointer py-2.5 text-[14px] font-semibold ${muted}`}>Past visits ({c.visits.filter((v) => v.came_on).length})</summary>
          <ul className="divide-y divide-line dark:divide-[#26386A]">{c.visits.filter((v) => v.came_on).map((v) => <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]"><span>{formatDate(v.came_on, SHORT)}{v.came_on !== v.due && <span className={muted}>, due {formatDate(v.due)}</span>}</span><VisitBadge status={v.status} /></li>)}</ul>
        </details>
      )}
    </article>
  )
}

export default function PaymentsTab({ patientId, name, onChange }) {
  const { data, error, reload } = useLive(() => getAccount(patientId), `account ${patientId}`)
  const [sheet, setSheet] = useState(null)
  const open = (kind, more) => setSheet({ kind, ...more })
  const close = () => setSheet(null)
  const done = () => { close(); reload(); onChange?.() } // onChange: the balance at the top of the patient page
  if (error && !data) return <div className="space-y-4"><Problem>{errorText(error)}</Problem><Button look="secondary" onClick={reload}>Try again</Button></div>
  if (!data) return <Loading className="h-72" />
  const sum = (list) => list.reduce((n, x) => n + Math.round(x.balance * 100), 0) / 100
  const bracesLeft = sum(data.braces), feesLeft = sum(data.fees)
  const total = Math.round((bracesLeft + feesLeft) * 100) / 100
  const active = data.braces.some((c) => c.status === 'active')
  const what = (p) => (p.contract_id ? 'Braces' : data.fees.find((f) => f.id === p.bill_id)?.description ?? 'Treatment')
  const link = `min-h-[44px] rounded text-[14px] font-semibold hover:underline ${ring}`
  return (
    <div className="space-y-8">
      <section className={`${panel} flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6`}>
        <div>
          <h2 className={`font-sans !text-[14px] !font-semibold ${muted}`}>Balance to pay</h2>
          <p className={`mt-1 font-display text-[38px] font-extrabold leading-none tabular-nums ${total > 0 ? 'text-[#94641C] dark:text-sparkle' : strong}`}>{peso(total)}</p>
          {bracesLeft > 0 && feesLeft > 0 && <p className={`mt-2 text-[14px] ${muted}`}>Braces {peso(bracesLeft)}, treatments {peso(feesLeft)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">{!active && <Button look="secondary" onClick={() => open('start')}>Start braces contract</Button>}<Button onClick={() => open('fee')}><Plus /> Add treatment fee</Button></div>
      </section>
      {data.braces.length > 0 && <section aria-label="Braces" className="space-y-3">{data.braces.map((c) => <Braces key={c.id} c={c} name={name} patient={patientId} open={open} />)}</section>}
      <section>
        <h2 className="mb-3 text-[20px]">Treatment fees</h2>
        {!data.fees.length ? <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>No treatment fees yet.</p> : (
          <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>
            {data.fees.map((f) => { const off = f.status === 'void'; return (
              <li key={f.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
                <div className="min-w-0 flex-1 basis-[220px]">
                  <p className={`break-words text-[15px] font-bold ${off ? `line-through ${muted}` : strong}`}>{f.description}</p>
                  <p className={`text-[13px] ${muted}`}>{dateText(f.created_at)}, {f.bill_no}{off && `. Voided: ${f.void_reason}`}</p>
                  {!off && f.discount > 0 && <p className={`text-[13px] ${muted}`}>{peso(f.price)} less {peso(f.discount)}{f.discount_reason && ` (${f.discount_reason})`}</p>}
                </div>
                <div className="text-right tabular-nums"><p className={`text-[15px] font-bold ${off ? `line-through ${muted}` : strong}`}>{peso(minus(f.price, f.discount))}</p>{!off && <p className={`text-[13px] font-semibold ${f.balance > 0 ? 'text-[#94641C] dark:text-sparkle' : 'text-emerald-700 dark:text-emerald-300'}`}>{f.balance > 0 ? `${peso(f.balance)} left` : 'Paid'}</p>}</div>
                {!off && <div className="flex items-center gap-4">{f.balance > 0 && <Button look="secondary" aria-label={`Record payment for ${f.description}`} onClick={() => open('pay', { target: { bill: f.id, title: f.description, balance: Number(f.balance) } })}>Pay</Button>}{f.can_void && !data.payments.some((p) => p.bill_id === f.id && !p.is_void) && <button type="button" aria-label={`Void ${f.description}`} className={`${link} ${muted}`} onClick={() => open('void', { title: 'Void fee', about: `${f.description}, ${peso(minus(f.price, f.discount))}`, run: (r) => voidFee(f.id, r) })}>Void</button>}</div>}
              </li>) })}
          </ul>
        )}
      </section>
      {data.payments.length > 0 && (
        <section>
          <h2 className="mb-3 text-[20px]">Payments</h2>
          <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>
            {data.payments.map((p) => (
              <li key={p.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1"><p className={`text-[15px] font-semibold ${p.is_void ? `line-through ${muted}` : ''}`}>{dateText(p.paid_at)}, {METHODS[p.method]}</p><p className={`break-words text-[13px] ${muted}`}>{what(p)}{p.ref && `, ref. ${p.ref}`}{p.by && `. Received by ${p.by}`}{p.is_void && `. Voided: ${p.void_reason}`}</p></div>
                <p className={`text-[16px] font-bold tabular-nums ${p.is_void ? `line-through ${muted}` : strong}`}>{peso(p.amount)}</p>
                {p.can_void && <button type="button" aria-label={`Void ${peso(p.amount)} payment`} className={`${link} ${muted}`} onClick={() => open('void', { title: 'Void payment', about: `${peso(p.amount)}, ${METHODS[p.method]}, ${dateText(p.paid_at)}`, run: (r) => voidPayment(p.id, r) })}>Void</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sheet?.kind === 'fee' && <FeeSheet patient={patientId} onClose={close} onDone={done} />}
      {sheet?.kind === 'pay' && <PaySheet patient={patientId} target={sheet.target} onClose={close} onDone={done} />}
      {sheet?.kind === 'start' && <StartBraces patient={patientId} onClose={close} onDone={done} />}
      {sheet?.kind === 'visit' && <BracesVisit b={sheet.b} onClose={close} onDone={done} />}
      {sheet?.kind === 'move' && <MoveAdjustment b={sheet.b} onClose={close} onDone={done} />}
      {sheet?.kind === 'edit' && <EditBraces c={sheet.c} onClose={close} onDone={done} />}
      {sheet?.kind === 'void' && <VoidSheet {...sheet} onClose={close} onDone={done} />}
    </div>
  )
}
