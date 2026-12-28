// Treatment plans: the list everyone sees, the plan with its teeth (dentist, with the PIN), and the printed estimate.
// The database decides what each person gets: receptionists never receive tooth numbers or treatments.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Receipt } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { addPlanItem, cancelItem, completeItem, createPlan, dayOf, editPlan, errorText, getEstimate, getPlans, getPlanSummaries, setItemPrice, undoItem } from './api'
import { Gate } from './clinical'
import { Amount, LONG, peso, SHORT, toAmount, useSave } from './money'
import { CHARTS, toothInfo } from './teeth'
import { Button, Field, Loading, muted, panel, Problem, ring, Sheet, strong, useAdmin, useLive } from './ui'

const TOOTH = /^([1-4][1-8]|[5-8][1-5])$/
const sumPrices = (list) => list.reduce((n, i) => n + Math.round(Number(i.price) * 100), 0) / 100
const live = (i) => i.status !== 'cancelled'

/** Plan totals, from the full plan (dentist) or as the database sent them (everyone else). */
export function summarize(plan) {
  if (!Array.isArray(plan.items)) return { ...plan, total: Number(plan.total), done_total: Number(plan.done_total) }
  const kept = plan.items.filter(live)
  const done = kept.filter((i) => i.status === 'completed')
  return { ...plan, count: kept.length, done: done.length, total: sumPrices(kept), done_total: sumPrices(done) }
}
const countOf = (s) => s.count ?? s.items

// Planned and done look different everywhere: royal blue for planned, green for done.
export const PLANNED = { chip: 'bg-[#E3EBFA] text-[#1F4AA8] ring-[#1F4AA8]/40 dark:bg-[#1F4AA8]/35 dark:text-[#C9D9F7] dark:ring-[#6E97EA]/60', dot: 'bg-[#1F4AA8] dark:bg-[#6E97EA]' }
export const DONE = { chip: 'bg-emerald-50 text-emerald-800 ring-emerald-600/40 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-400/50', dot: 'bg-emerald-600 dark:bg-emerald-400' }

export function Progress({ done, count, className = '' }) {
  const percent = count ? Math.round((done / count) * 100) : 0
  return (
    <div className={className}>
      <p className="text-[14px] font-semibold">{count ? `${done} of ${count} done` : 'No treatments'}</p>
      <div role="img" aria-label={`${percent}% done`} className="mt-1.5 h-2 overflow-hidden rounded-full bg-ice dark:bg-[#0A1430]">
        <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

/** Small read-only map: every tooth in the plan, blue when planned, green when done. */
export function ToothMap({ items }) {
  const state = {}
  for (const i of items.filter(live)) if (i.tooth) state[i.tooth] = i.status === 'completed' && state[i.tooth] !== 'planned' ? 'done' : 'planned'
  const child = Object.keys(state).some((k) => k >= '50')
  const row = (teeth) => (
    <div className="flex gap-[2px]">
      {teeth.map((k, n) => {
        const s = state[k]
        return (
          <span key={k} title={`${k}, ${toothInfo(k).name}`}
            className={`flex h-8 min-w-0 flex-1 items-center justify-center rounded-md text-[11px] font-bold tabular-nums ring-1 ring-inset ${n === teeth.length / 2 ? 'ml-1.5' : ''} ${s ? (s === 'done' ? DONE.chip : PLANNED.chip) : `ring-line dark:ring-[#26386A] ${muted} opacity-60`}`}>
            {k}
          </span>
        )
      })}
    </div>
  )
  const jaws = [['adult', 'Adult teeth']].concat(child ? [['child', 'Baby teeth']] : [])
  return (
    <figure aria-label={`Tooth map. Planned: ${Object.keys(state).filter((k) => state[k] === 'planned').join(', ') || 'none'}. Done: ${Object.keys(state).filter((k) => state[k] === 'done').join(', ') || 'none'}.`}>
      <div className="space-y-3" aria-hidden="true">
        {jaws.map(([chart, label]) => (
          <div key={chart} className={chart === 'child' ? 'mx-auto max-w-[260px]' : ''}>
            {child && <p className={`mb-1 text-[12px] font-semibold ${muted}`}>{label}</p>}
            <div className="space-y-1.5">{row([...CHARTS[chart][0], ...CHARTS[chart][1]])}<div className="border-t border-dashed border-line dark:border-[#26386A]" />{row([...CHARTS[chart][2], ...CHARTS[chart][3]])}</div>
          </div>
        ))}
      </div>
      <figcaption className={`mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] ${muted}`}>
        <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${PLANNED.dot}`} />Planned</span>
        <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${DONE.dot}`} />Done</span>
        {!Object.keys(state).length && <span>No tooth numbers in this plan.</span>}
      </figcaption>
    </figure>
  )
}

// ---------- Printed estimate ----------

/** Shows the estimate only on paper. The database sends treatments only when the dentist's PIN is entered. */
export function usePrintEstimate() {
  const [e, setE] = useState(null)
  useEffect(() => {
    if (!e) return undefined
    const done = () => { document.body.classList.remove('printing'); setE(null) }
    document.body.classList.add('printing')
    window.addEventListener('afterprint', done)
    const t = setTimeout(() => window.print(), 50)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done); document.body.classList.remove('printing') }
  }, [e])
  const print = async (planId) => setE(await getEstimate(planId))
  const paper = e && createPortal(<Estimate e={e} />, document.body)
  return { print, paper }
}

// Paper only: fixed light colours (no dark mode), so it prints the same from any screen.
function Estimate({ e }) {
  return (
    <div id="print-root">
      <header className="flex items-start justify-between gap-6 border-b-2 border-[#102B66] pb-4">
        <div>
          <p className="font-display text-[22px] font-black text-[#102B66]">{e.clinic}</p>
          {e.address && <p className="text-[12px]">{e.address}</p>}
          {e.phone && <p className="text-[12px]">{e.phone}</p>}
        </div>
        <p className="font-display text-[26px] font-black uppercase tracking-wide text-[#102B66]">Estimate</p>
      </header>
      <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1.5 text-[13px]">
        {[['Patient', e.patient], ['Plan', e.title], ['Dentist', e.dentist], ['Plan date', formatDate(e.day, LONG)], ['Printed', formatDate(dayOf(), LONG)]].map(([k, v]) => (
          <div key={k} className="flex gap-2"><dt className="w-20 shrink-0 text-[#5B6479]">{k}</dt><dd className="font-semibold">{v || '—'}</dd></div>
        ))}
      </dl>
      {e.items ? (
        <table className="mt-5 w-full border-collapse text-[13px]">
          <thead><tr className="border-b border-[#102B66] text-left"><th className="py-1.5 pr-3">#</th><th className="py-1.5 pr-3">Treatment</th><th className="py-1.5 pr-3">Tooth</th><th className="py-1.5 text-right">Price</th></tr></thead>
          <tbody>
            {e.items.map((i, n) => (
              <tr key={n} className="border-b border-[#E5DED0]"><td className="py-1.5 pr-3 tabular-nums">{n + 1}</td><td className="py-1.5 pr-3">{i.description}{i.done && ' (done)'}</td><td className="py-1.5 pr-3 tabular-nums">{i.tooth || '—'}</td><td className="py-1.5 text-right tabular-nums">{peso(i.price)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-5 text-[13px]">Treatments in this plan: <strong>{e.count}</strong></p>
      )}
      <p className="mt-3 flex justify-end gap-6 text-[16px] font-bold"><span>Total estimate</span><span className="tabular-nums">{peso(e.total)}</span></p>
      <p className="mt-8 rounded-lg border-2 border-[#102B66] px-4 py-3 text-[13px] font-semibold">This is an estimate, not a receipt. It does not show any payment.</p>
    </div>
  )
}

// ---------- Forms ----------

const newRow = () => ({ key: crypto.randomUUID(), service: '', description: '', tooth: '', price: '' })
const rowProblem = (r) => {
  if (!r.service && !r.description.trim()) return 'Choose a service, or type what the treatment is.'
  if (r.tooth.trim() && !TOOTH.test(r.tooth.trim())) return 'Use a tooth number from the chart, like 16 or 55.'
  const p = toAmount(r.price)
  if (Number.isNaN(p) || r.price === '') return 'Enter a price for every treatment (0 if it’s free).'
  return ''
}
const rowArgs = (r) => ({ key: r.key, service: r.service || null, description: r.description.trim(), tooth: r.tooth.trim(), price: toAmount(r.price) })

/** One treatment: service (or typed), tooth and price. */
function ItemFields({ r, set, onRemove }) {
  const { clinic } = useAdmin()
  const services = clinic.services.filter((s) => !s.is_braces) // braces have their own contract in Payments
  const pick = (id) => {
    const s = services.find((x) => x.id === id)
    set({ service: id, price: r.price === '' && s?.price_from ? String(Number(s.price_from)) : r.price })
  }
  return (
    <div className="space-y-3">
      <Field label="Treatment">{(id) => <select id={id} className="field" value={r.service} onChange={(e) => pick(e.target.value)}><option value="">Other (type it)</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Field>
      {!r.service && <Field label="What is it?" maxLength={200} placeholder="e.g. Temporary filling" value={r.description} onChange={(e) => set({ description: e.target.value })} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tooth" hint="optional" inputMode="numeric" maxLength={2} placeholder="e.g. 16" value={r.tooth} onChange={(e) => set({ tooth: e.target.value.replace(/\D/g, '') })} />
        <Amount label="Price" value={r.price} onChange={(price) => set({ price })} />
      </div>
      {onRemove && <button type="button" onClick={onRemove} className={`min-h-[44px] rounded text-[14px] font-semibold text-red-700 hover:underline dark:text-red-300 ${ring}`}>Remove this treatment</button>}
    </div>
  )
}

function PlanHeaderFields({ v, set }) {
  const { dentists, dentistName } = useAdmin()
  const left = v.dentist && !dentists.some((d) => d.id === v.dentist)
  return (
    <>
      <Field label="Plan name" maxLength={120} placeholder="e.g. Fillings and cleaning" value={v.title} onChange={(e) => set({ title: e.target.value })} />
      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <Field label="Dentist">{(id) => (
          <select id={id} className="field" value={v.dentist} onChange={(e) => set({ dentist: e.target.value })}>
            {!v.dentist && <option value="">Choose</option>}
            {dentists.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            {left && <option value={v.dentist}>{dentistName(v.dentist)} (left)</option>}
          </select>)}</Field>
        <Field label="Date" type="date" max={dayOf()} value={v.day} onChange={(e) => set({ day: e.target.value })} />
      </div>
    </>
  )
}
const headerProblem = (v) => (!v.title.trim() ? 'Give the plan a name, like “Fillings and cleaning”.' : !v.dentist ? 'Choose the dentist.' : !v.day || v.day > dayOf() ? 'Choose today or an earlier date.' : '')

function NewPlanSheet({ patientId, defaultDentist, c, onClose, onDone }) {
  const { toast } = useAdmin()
  const [v, setV] = useState({ title: '', dentist: defaultDentist ?? '', day: dayOf() })
  const [rows, setRows] = useState([newRow()])
  const s = useSave()
  const setRow = (n, p) => { setRows((x) => x.map((r, i) => (i === n ? { ...r, ...p } : r))); s.setProblem('') }
  const total = sumPrices(rows.map((r) => ({ price: toAmount(r.price) || 0 })))
  const check = () => headerProblem(v) || rows.map(rowProblem).find(Boolean) || ''
  return (
    <Sheet title="New treatment plan" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(check, async (key) => {
        try { await createPlan({ p_patient: patientId, p_key: key, p_title: v.title.trim(), p_dentist: v.dentist, p_day: v.day, p_items: rows.map(rowArgs) }) } catch (err) { c.lost(err); throw err }
        toast('Treatment plan saved.'); onDone()
      }) }}>
        <PlanHeaderFields v={v} set={(p) => { setV({ ...v, ...p }); s.setProblem('') }} />
        <fieldset className="space-y-4">
          <legend className="text-[15px] font-bold">Treatments</legend>
          {rows.map((r, n) => (
            <div key={r.key} className="rounded-xl p-4 ring-1 ring-inset ring-line dark:ring-[#26386A]">
              <p className={`mb-2 text-[13px] font-semibold ${muted}`}>Treatment {n + 1}</p>
              <ItemFields r={r} set={(p) => setRow(n, p)} onRemove={rows.length > 1 ? () => setRows(rows.filter((_, i) => i !== n)) : null} />
            </div>
          ))}
          {rows.length < 50 && <Button look="secondary" className="w-full" onClick={() => setRows([...rows, newRow()])}><Plus /> Add another treatment</Button>}
        </fieldset>
        <div className={`flex items-baseline justify-between rounded-xl bg-cream px-4 py-3 dark:bg-[#0A1430] ${strong}`}><span className="text-[14px] font-semibold">Total estimate</span><span className="font-display text-[22px] font-extrabold tabular-nums">{peso(total)}</span></div>
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Save plan</Button>
      </form>
    </Sheet>
  )
}

// ---------- One plan ----------

const STATUS_TEXT = { proposed: 'Planned', completed: 'Done', cancelled: 'Cancelled' }

/** mode: view | edit | add | price | cancel. Each form has its own save key, so a double tap saves once. */
function PlanSheet({ plan, detailed, c, onChanged, onClose, print }) {
  const { toast, isDentist } = useAdmin()
  const [mode, setMode] = useState({ kind: 'view' })
  const [busy, setBusy] = useState(null) // item id while a tap is being saved
  const [problem, setProblem] = useState('')
  const s = summarize(plan)
  const back = () => { setMode({ kind: 'view' }); setProblem('') }
  async function run(id, action, text, undo) {
    if (busy) return
    setBusy(id)
    setProblem('')
    try {
      await action()
      await onChanged()
      toast(text, undo)
    } catch (e) { setProblem(errorText(e)); c?.lost(e) }
    setBusy(null)
  }
  const done = (i) => run(i.id, () => completeItem(i.id), Number(i.price) > 0 ? `Done. ${peso(i.price)} added to the balance.` : 'Marked done.',
    () => undoItem(i.id).then(onChanged).catch((e) => toast(errorText(e))))
  const undo = (i) => run(i.id, () => undoItem(i.id), Number(i.price) > 0 ? 'Undone. The fee was voided.' : 'Undone.')

  const title = mode.kind === 'edit' ? 'Edit plan' : mode.kind === 'add' ? 'Add treatment' : mode.kind === 'price' ? 'Change price' : mode.kind === 'cancel' ? 'Cancel treatment' : s.title
  return (
    <Sheet title={title} onClose={() => !busy && (mode.kind === 'view' ? onClose() : back())}>
      {mode.kind === 'edit' && <EditPlanForm plan={s} c={c} onDone={async () => { await onChanged(); toast('Plan saved.'); back() }} />}
      {mode.kind === 'add' && <AddItemForm plan={s} c={c} onDone={async () => { await onChanged(); toast('Treatment added.'); back() }} />}
      {mode.kind === 'price' && <PriceForm item={mode.item} c={c} onDone={async () => { await onChanged(); toast('Price changed.'); back() }} />}
      {mode.kind === 'cancel' && <CancelForm item={mode.item} c={c} onDone={async () => { await onChanged(); toast('Treatment cancelled.'); back() }} />}
      {mode.kind !== 'view' && <Button look="quiet" className="mt-3 w-full" onClick={back}>Back to the plan</Button>}
      {mode.kind === 'view' && (
        <div className="space-y-6">
          <div className="space-y-4 border-b border-line pb-5 dark:border-[#26386A]">
            <p className={`text-[14px] ${muted}`}>{s.dentist || 'No dentist'}, {formatDate(s.plan_date, LONG)}</p>
            <Progress done={s.done} count={countOf(s)} />
            <dl className="grid grid-cols-2 gap-4">
              <div><dt className={`text-[13px] ${muted}`}>Total price</dt><dd className={`font-display text-[20px] font-extrabold tabular-nums ${strong}`}>{peso(s.total)}</dd></div>
              <div><dt className={`text-[13px] ${muted}`}>Done so far</dt><dd className={`font-display text-[20px] font-extrabold tabular-nums ${strong}`}>{peso(s.done_total)}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button look="secondary" onClick={() => print(s.id).catch((e) => setProblem(errorText(e)))}><Receipt /> Print estimate</Button>
              {detailed && <Button look="secondary" onClick={() => setMode({ kind: 'edit' })}>Edit plan</Button>}
            </div>
          </div>
          {!detailed ? (
            <p className={`rounded-xl bg-ice px-4 py-3 text-[14px] dark:bg-[#0A1430] ${muted}`}>{isDentist ? 'Enter your PIN on the plans page to see the teeth and treatments.' : 'Tooth numbers and treatments are only for the dentist. The printed estimate shows the plan name and total.'}</p>
          ) : (
            <>
              <section aria-labelledby="map-h"><h3 id="map-h" className="mb-3 text-[16px]">Teeth</h3><ToothMap items={plan.items} /></section>
              <section aria-labelledby="items-h">
                <div className="mb-2 flex items-center justify-between gap-3"><h3 id="items-h" className="text-[16px]">Treatments</h3><Button look="quiet" onClick={() => setMode({ kind: 'add' })}><Plus /> Add</Button></div>
                <ul className="divide-y divide-line dark:divide-[#26386A]">
                  {plan.items.map((i) => {
                    const off = i.status === 'cancelled', ok = i.status === 'completed'
                    return (
                      <li key={i.id} className="py-3.5">
                        <div className="flex items-start gap-3">
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[13px] font-bold tabular-nums ring-1 ring-inset ${off ? `ring-line dark:ring-[#26386A] ${muted}` : ok ? DONE.chip : PLANNED.chip}`}>{i.tooth || '—'}</span>
                          <div className="min-w-0 flex-1">
                            <p className={`break-words text-[15px] font-semibold ${off ? `line-through ${muted}` : strong}`}>{i.description}</p>
                            <p className={`text-[13px] ${muted}`}>
                              {STATUS_TEXT[i.status] ?? 'Planned'}
                              {ok && i.completed_at && `, ${formatDate(dayOf(i.completed_at), SHORT)}`}{ok && i.completed_by && ` by ${i.completed_by}`}
                              {off && i.cancel_reason && `: ${i.cancel_reason}`}
                            </p>
                          </div>
                          <p className={`shrink-0 text-[15px] font-bold tabular-nums ${off ? `line-through ${muted}` : strong}`}>{peso(i.price)}</p>
                        </div>
                        {!off && (
                          <div className="mt-2 flex flex-wrap gap-2 pl-12">
                            {!ok && <Button busy={busy === i.id} disabled={Boolean(busy)} onClick={() => done(i)}>Mark done</Button>}
                            {!ok && <Button look="quiet" disabled={Boolean(busy)} onClick={() => setMode({ kind: 'price', item: i })}>Change price</Button>}
                            {!ok && <Button look="quiet" className="!text-red-700 dark:!text-red-300" disabled={Boolean(busy)} onClick={() => setMode({ kind: 'cancel', item: i })}>Cancel</Button>}
                            {ok && i.can_undo && <Button look="secondary" busy={busy === i.id} disabled={Boolean(busy)} onClick={() => undo(i)}>Undo done</Button>}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            </>
          )}
          <Problem>{problem}</Problem>
        </div>
      )}
    </Sheet>
  )
}

function EditPlanForm({ plan, c, onDone }) {
  const [v, setV] = useState({ title: plan.title, dentist: plan.dentist_id ?? '', day: plan.plan_date })
  const s = useSave()
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => headerProblem(v), async () => {
      try { await editPlan(plan.id, v.title.trim(), v.dentist, v.day) } catch (err) { c.lost(err); throw err }
      await onDone()
    }) }}>
      <PlanHeaderFields v={v} set={(p) => { setV({ ...v, ...p }); s.setProblem('') }} />
      <Problem>{s.problem}</Problem>
      <Button type="submit" className="w-full" busy={s.busy}>Save plan</Button>
    </form>
  )
}

function AddItemForm({ plan, c, onDone }) {
  const [r, setR] = useState(newRow)
  const s = useSave()
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => rowProblem(r), async (key) => {
      const a = rowArgs(r)
      try { await addPlanItem({ p_plan: plan.id, p_key: key, p_service: a.service, p_description: a.description, p_tooth: a.tooth, p_price: a.price }) } catch (err) { c.lost(err); throw err }
      await onDone()
    }) }}>
      <p className={`text-[14px] ${muted}`}>{plan.title}</p>
      <ItemFields r={r} set={(p) => { setR({ ...r, ...p }); s.setProblem('') }} />
      <Problem>{s.problem}</Problem>
      <Button type="submit" className="w-full" busy={s.busy}>Add treatment</Button>
    </form>
  )
}

function PriceForm({ item, c, onDone }) {
  const [price, setPrice] = useState(String(Number(item.price)))
  const s = useSave()
  const check = () => (price === '' || Number.isNaN(toAmount(price)) ? 'Enter the price as a number, like 1500 or 1500.50.' : '')
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(check, async () => {
      try { await setItemPrice(item.id, toAmount(price)) } catch (err) { c.lost(err); throw err }
      await onDone()
    }) }}>
      <p className="break-words text-[15px] font-semibold">{item.description}{item.tooth && `, tooth ${item.tooth}`}</p>
      <p className={`text-[14px] ${muted}`}>Now {peso(item.price)}. The change is saved in the history with your name.</p>
      <Amount label="New price" value={price} onChange={(x) => { setPrice(x); s.setProblem('') }} />
      <Problem>{s.problem}</Problem>
      <Button type="submit" className="w-full" busy={s.busy}>Save price</Button>
    </form>
  )
}

function CancelForm({ item, c, onDone }) {
  const [reason, setReason] = useState('')
  const s = useSave()
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => (reason.trim() ? '' : 'Write why, so everyone knows later.'), async () => {
      try { await cancelItem(item.id, reason) } catch (err) { c.lost(err); throw err }
      await onDone()
    }) }}>
      <p className="break-words text-[15px] font-semibold">{item.description}{item.tooth && `, tooth ${item.tooth}`}, {peso(item.price)}</p>
      <p className={`text-[14px] leading-relaxed ${muted}`}>It stays on the plan, crossed out, with your name and reason. It no longer counts in the total.</p>
      <Field label="Why?" maxLength={200} placeholder="e.g. Patient chose a crown instead" value={reason} onChange={(e) => { setReason(e.target.value); s.setProblem('') }} />
      <Problem>{s.problem}</Problem>
      <Button type="submit" look="danger" className="w-full" busy={s.busy}>Cancel treatment</Button>
    </form>
  )
}

// ---------- The tab ----------

export default function PlansTab({ patientId, dentistId, c, onMoney }) {
  const { isDentist, me, dentists } = useAdmin()
  const detailed = isDentist && c.state === 'open'
  const plans = useLive(() => (detailed ? getPlans(patientId) : getPlanSummaries(patientId)), `${detailed ? 'plans' : 'summaries'} ${patientId}`)
  const [open, setOpen] = useState(null) // plan id
  const [adding, setAdding] = useState(false)
  const estimate = usePrintEstimate()
  const reload = async () => { await plans.reload(); onMoney?.() }
  useEffect(() => { if (plans.error) c.lost(plans.error) }, [plans.error]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = (plans.data ?? []).map(summarize)
  const current = open && plans.data?.find((p) => p.id === open)
  const usual = dentists.some((d) => d.id === dentistId) ? dentistId : dentists.some((d) => d.id === me.user_id) ? me.user_id : dentists[0]?.id
  const cell = 'px-4 py-3.5 align-middle'
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[20px]">Treatment plans</h2><p className={`text-[14px] ${muted}`}>{detailed ? 'Open a plan to see the teeth and mark treatments done.' : 'Plan names, progress and prices.'}</p></div>
        {detailed && <Button onClick={() => setAdding(true)}><Plus /> New plan</Button>}
      </div>
      {isDentist && !detailed && <Gate c={c}>{() => null}</Gate>}
      {plans.error && !plans.data ? <div className="space-y-3"><Problem>{errorText(plans.error)}</Problem><Button look="secondary" onClick={plans.reload}>Try again</Button></div>
        : !plans.data ? <Loading className="h-40" />
        : !list.length ? <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>No treatment plans yet.{detailed && ' Tap New plan to make one.'}</p>
        : (
          <>
            {/* Phones: cards */}
            <ul className="space-y-3 md:hidden">
              {list.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setOpen(p.id)} className={`${panel} block w-full p-4 text-left hover:bg-cream dark:hover:bg-[#14295A] ${ring}`}>
                    <p className={`break-words text-[16px] font-bold ${strong}`}>{p.title}</p>
                    <p className={`text-[13px] ${muted}`}>{p.dentist || 'No dentist'}, {formatDate(p.plan_date, SHORT)}</p>
                    <Progress done={p.done} count={countOf(p)} className="mt-3" />
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-[14px]">
                      <div><dt className={`text-[12px] ${muted}`}>Total price</dt><dd className="font-bold tabular-nums">{peso(p.total)}</dd></div>
                      <div><dt className={`text-[12px] ${muted}`}>Done so far</dt><dd className="font-bold tabular-nums">{peso(p.done_total)}</dd></div>
                    </dl>
                  </button>
                </li>
              ))}
            </ul>
            {/* iPad and desktop: table */}
            <div className={`${panel} hidden overflow-hidden md:block`}>
              <table className="w-full text-left text-[14px]">
                <thead className={`border-b border-line text-[13px] dark:border-[#26386A] ${muted}`}>
                  <tr><th scope="col" className={`${cell} font-semibold`}>Plan</th><th scope="col" className={`${cell} font-semibold`}>Dentist</th><th scope="col" className={`${cell} font-semibold`}>Date</th><th scope="col" className={`${cell} w-[170px] font-semibold`}>Progress</th><th scope="col" className={`${cell} text-right font-semibold`}>Total price</th><th scope="col" className={`${cell} text-right font-semibold`}>Done so far</th></tr>
                </thead>
                <tbody className="divide-y divide-line dark:divide-[#26386A]">
                  {list.map((p) => (
                    <tr key={p.id} className="hover:bg-cream dark:hover:bg-[#14295A]">
                      <td className={cell}><button type="button" onClick={() => setOpen(p.id)} className={`min-h-[44px] break-words rounded text-left font-bold hover:underline ${strong} ${ring}`}>{p.title}</button></td>
                      <td className={cell}>{p.dentist || <span className={muted}>None</span>}</td>
                      <td className={`${cell} whitespace-nowrap`}>{formatDate(p.plan_date, SHORT)}</td>
                      <td className={cell}><Progress done={p.done} count={countOf(p)} /></td>
                      <td className={`${cell} text-right font-bold tabular-nums`}>{peso(p.total)}</td>
                      <td className={`${cell} text-right tabular-nums`}>{peso(p.done_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      {current && <PlanSheet plan={current} detailed={detailed && Array.isArray(current.items)} c={c} onChanged={reload} onClose={() => setOpen(null)} print={estimate.print} />}
      {adding && <NewPlanSheet patientId={patientId} defaultDentist={usual} c={c} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
      {estimate.paper}
    </div>
  )
}

// ---------- Beside the dental chart ----------

/** Completed and planned treatments from every plan. Tap a tooth number to open that tooth. */
export function PlanLists({ patientId, c, onTooth }) {
  const plans = useLive(() => getPlans(patientId), `chart plans ${patientId}`)
  const [tab, setTab] = useState('planned')
  useEffect(() => { if (plans.error) c.lost(plans.error) }, [plans.error]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = (plans.data ?? []).flatMap((p) => p.items.map((i) => ({ ...i, plan: p.title })))
  const lists = {
    planned: all.filter((i) => i.status === 'proposed'),
    completed: all.filter((i) => i.status === 'completed').sort((a, b) => String(b.completed_at).localeCompare(String(a.completed_at))),
  }
  const shown = lists[tab]
  return (
    <section className={`${panel} p-4 sm:p-5 xl:sticky xl:top-6`} aria-labelledby="plan-lists-h">
      <h2 id="plan-lists-h" className="text-[18px]">Treatments</h2>
      <div className="mt-3 grid grid-cols-2 rounded-xl bg-ice p-1 dark:bg-[#0A1430]" role="group" aria-label="Show">
        {[['completed', 'Completed'], ['planned', 'Planned']].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] rounded-lg px-2 text-[14px] font-semibold ${ring} ${tab === k ? `bg-white shadow-sm dark:bg-brand ${strong}` : muted}`}>{l} ({lists[k].length})</button>
        ))}
      </div>
      {plans.error && !plans.data ? <div className="mt-3"><Problem>{errorText(plans.error)}</Problem></div>
        : !plans.data ? <Loading className="mt-3 h-24" />
        : !shown.length ? <p className={`mt-3 text-[14px] ${muted}`}>{tab === 'planned' ? 'Nothing planned. Add treatments in Treatment plans.' : 'Nothing done yet.'}</p>
        : (
          <ul className="mt-2 divide-y divide-line dark:divide-[#26386A] xl:max-h-[60vh] xl:overflow-y-auto">
            {shown.map((i) => {
              const chip = `grid h-11 w-11 shrink-0 place-items-center rounded-lg text-[14px] font-bold tabular-nums ring-1 ring-inset ${tab === 'completed' ? DONE.chip : PLANNED.chip}`
              return (
                <li key={i.id} className="flex items-center gap-3 py-2.5">
                  {i.tooth ? <button type="button" onClick={() => onTooth(i.tooth)} aria-label={`Open tooth ${i.tooth}`} className={`${chip} hover:brightness-95 ${ring}`}>{i.tooth}</button> : <span className={chip} aria-hidden="true">—</span>}
                  <div className="min-w-0 flex-1">
                    <p className={`break-words text-[14px] font-semibold ${strong}`}>{i.description}</p>
                    <p className={`break-words text-[12.5px] ${muted}`}>{i.plan}{tab === 'completed' && i.completed_at && `, ${formatDate(dayOf(i.completed_at), SHORT)}`}</p>
                  </div>
                  <p className="shrink-0 text-[13px] font-semibold tabular-nums">{peso(i.price)}</p>
                </li>
              )
            })}
          </ul>
        )}
    </section>
  )
}
