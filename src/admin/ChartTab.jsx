import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { dayOf, errorText, saveTeeth } from './api'
import { CHARTS, codes, CONDITIONS, currentTeeth, describe, EMPTY, hasSurfaces, isExtracted, isMissing, MARKS, needsTreatment, QUADRANTS, RESTORATIONS, sameTooth, SURGERY, teethOf, toothInfo } from './teeth'
import { PlanLists } from './plans'
import { SurfaceRing, ToothDrawing, ToothShades } from './Tooth'
import { Button, Field, muted, panel, Problem, ring, Sheet, strong, useAdmin } from './ui'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' }
const strip = (tooth, t) => ({ tooth, condition: t.condition, surgery: t.surgery, restoration: t.restoration, marks: t.marks, root_canal: t.root_canal, bracket: t.bracket, note: t.note })
const picked = (on) => `rounded-xl ring-inset transition-colors ${ring} ${on ? 'bg-ice ring-2 ring-brand dark:bg-[#14295A] dark:ring-sparkle' : 'ring-1 ring-line hover:bg-cream dark:ring-[#3A4F88] dark:hover:bg-[#14295A]/60'}`

const RED = 'text-[#C0213A] dark:text-[#FF9AA8]'

/** Upper teeth read codes, tooth, surfaces, number; lower teeth mirror that, so the numbers meet in the middle. */
function ToothButton({ tooth, t, onOpen }) {
  const { upper, name } = toothInfo(tooth)
  const list = codes(t)
  const parts = [
    <span key="c" className="flex flex-col items-center text-[11px] font-bold leading-[1.25]">
      {list.map((c) => <span key={c.code} className={c.treat ? RED : c.gray ? muted : 'text-[#1F4AA8] dark:text-[#A9C6F5]'}>{c.code}</span>)}
      {t.note && <span className="my-1 h-1.5 w-1.5 rounded-full bg-sparkle" />}
    </span>,
    <ToothDrawing key="d" tooth={tooth} t={t} className={`h-[66px] w-full max-w-[46px] transition-transform duration-300 ease-lux sm:h-[86px] ${upper ? 'group-hover:-translate-y-1' : 'group-hover:translate-y-1'}`} />,
    <SurfaceRing key="s" tooth={tooth} marks={t.marks} className={`h-[26px] w-[26px] sm:h-[28px] sm:w-[28px] ${hasSurfaces(t) ? '' : 'opacity-35'}`} />,
    <span key="n" className={`rounded-full px-1.5 py-0.5 text-[13px] font-bold tabular-nums ${needsTreatment(t) ? `bg-red-50 dark:bg-red-950/60 ${RED}` : strong}`}>{tooth}</span>,
  ]
  return (
    <button type="button" onClick={onOpen} aria-label={`Tooth ${tooth}, ${name}. ${describe(t)}${t.note ? '. Has a note' : ''}`}
      className={`group flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl px-px py-2 transition-colors hover:bg-cream dark:hover:bg-[#14295A] ${upper ? 'justify-end' : 'justify-start'} ${ring}`}>
      {upper ? parts : parts.reverse()}
    </button>
  )
}

function ToothSheet({ patientId, order, tooth, teeth, log, c, onMove, onClose }) {
  const { toast } = useAdmin()
  const saved = teeth[tooth] ?? EMPTY
  const start = () => (c.drafts.tooth?.tooth === tooth ? c.drafts.tooth.t : saved) // kept if the records locked halfway
  const [t, setT] = useState(start)
  const [mark, setMark] = useState('decay')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => { setT(start()); setProblem('') }, [tooth]) // eslint-disable-line react-hooks/exhaustive-deps
  const info = toothInfo(tooth)
  const dirty = !sameTooth(t, saved)
  const past = log.filter((r) => r.tooth === tooth)
  const at = order.indexOf(tooth)

  const update = (next) => { setT(next); c.drafts.tooth = { tooth, t: next }; setProblem('') }
  const set = (p) => update({ ...t, ...p })
  // Clears whatever no longer makes sense, e.g. a filling on a tooth that was extracted.
  const tidy = (next) => {
    const gone = isMissing(next)
    if (gone && next.surgery === 'to_extract') next.surgery = null
    if (!hasSurfaces(next)) Object.assign(next, { marks: {}, bracket: false })
    if (gone || next.condition === 'unerupted') next.root_canal = false
    if (next.restoration && (next.condition === 'unerupted' || Boolean(RESTORATIONS[next.restoration].missing) !== gone)) next.restoration = null
    update(next)
  }
  const setCondition = (condition) => tidy({ ...t, condition, surgery: isExtracted(t) ? null : t.surgery })
  const setSurgery = (k) => {
    const surgery = t.surgery === k ? null : k
    const wasMissing = t.condition.startsWith('missing')
    tidy({ ...t, surgery, condition: wasMissing || k !== 'to_extract' ? 'present' : t.condition })
  }
  const pick = (s) => {
    const marks = { ...t.marks }
    if (marks[s] === mark) delete marks[s]
    else marks[s] = mark
    set({ marks })
  }
  async function save(then) {
    if (!dirty) return then()
    setBusy(true)
    setProblem('')
    try {
      await saveTeeth(patientId, [strip(tooth, t)])
      delete c.drafts.tooth
      await c.reload()
      toast(`Tooth ${tooth} saved.`)
      setBusy(false)
      then()
    } catch (e) {
      setBusy(false)
      setProblem(errorText(e))
      c.lost(e)
    }
  }
  const close = () => { if (!busy && (!dirty || window.confirm(`Close without saving tooth ${tooth}?`))) { delete c.drafts.tooth; onClose() } }
  const go = (n) => save(() => onMove(order[n]))
  const gone = isMissing(t)
  const title = 'mb-2.5 text-[15px] font-bold'

  return (
    <Sheet title={`Tooth ${tooth}`} onClose={close}>
      <div className="space-y-6 pb-20">
        <div className={`flex items-center gap-4 rounded-2xl bg-gradient-to-b from-cream to-ice p-5 dark:from-[#14295A] dark:to-[#0A1430] ${strong}`}>
          <ToothDrawing tooth={tooth} t={t} className="h-[132px] w-[70px] shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[18px] font-extrabold leading-snug">{info.name}</p>
            <p className={`mt-1 text-[14px] ${muted}`}>{describe(t)}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button type="button" disabled={busy || at === 0} onClick={() => go(at - 1)} aria-label="Previous tooth" className={`grid h-11 w-11 place-items-center rounded-xl hover:bg-ice disabled:opacity-30 dark:hover:bg-[#14295A] ${ring}`}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" disabled={busy || at === order.length - 1} onClick={() => go(at + 1)} aria-label="Next tooth" className={`grid h-11 w-11 place-items-center rounded-xl hover:bg-ice disabled:opacity-30 dark:hover:bg-[#14295A] ${ring}`}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>

        <fieldset>
          <legend className={title}>Condition</legend>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(CONDITIONS).map(([k, x]) => {
              const on = t.condition === k && !isExtracted(t)
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => setCondition(k)} className={`flex min-h-[66px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center text-[12px] font-medium leading-tight ${picked(on)}`}>
                  <span className={`text-[16px] font-bold ${x.treat ? 'text-[#C0213A] dark:text-[#FF9AA8]' : strong}`}>{x.code}</span>{x.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {hasSurfaces(t) && (
          <fieldset>
            <legend className="text-[15px] font-bold">Surfaces</legend>
            <p className={`mb-3 mt-0.5 text-[13px] ${muted}`}>Choose decay or a filling, then tap where it is. Tap again to clear.</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(MARKS).map(([k, m]) => (
                <button key={k} type="button" aria-pressed={mark === k} onClick={() => setMark(k)} className={`flex min-h-[44px] items-center gap-2 px-3 text-[14px] font-medium ${picked(mark === k)}`}>
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: m.color }} />{m.label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-5">
              <SurfaceRing tooth={tooth} marks={t.marks} onPick={pick} className={`h-[172px] w-[172px] shrink-0 ${strong}`} />
              <dl className="min-w-0 space-y-1.5 text-[12.5px] leading-snug">
                {[...'BMODL'].map((s) => <div key={s} className="flex gap-2"><dt className="w-3.5 shrink-0 font-bold">{s}</dt><dd className={muted}>{info.surfaces[s]}</dd></div>)}
              </dl>
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="text-[15px] font-bold">Restorations</legend>
          <p className={`mb-3 mt-0.5 text-[13px] ${muted}`}>{gone ? 'What replaced this tooth?' : 'To add a bridge tooth, implant or denture, mark the tooth missing or extracted first.'}</p>
          <div className="flex flex-wrap gap-2">
            {[
              ...Object.entries(RESTORATIONS).map(([k, r]) => [k, r.label, t.restoration === k, Boolean(r.missing) === gone && t.condition !== 'unerupted', () => set({ restoration: t.restoration === k ? null : k })]),
              ['rct', 'Root canal', t.root_canal, !gone && t.condition !== 'unerupted', () => set({ root_canal: !t.root_canal })],
              ['bracket', 'Bracket', t.bracket, hasSurfaces(t), () => set({ bracket: !t.bracket })],
            ].map(([k, label, on, can, act]) => <button key={k} type="button" aria-pressed={on} disabled={!can} onClick={act} className={`min-h-[44px] px-3.5 text-[14px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${picked(on)}`}>{label}</button>)}
          </div>
        </fieldset>

        <fieldset>
          <legend className={title}>Surgery</legend>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(SURGERY).map(([k, x]) => (
              <button key={k} type="button" aria-pressed={t.surgery === k} onClick={() => setSurgery(k)} className={`flex min-h-[66px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center text-[12px] font-medium leading-tight ${picked(t.surgery === k)}`}>
                <span className={`text-[16px] font-bold ${x.treat ? 'text-[#C0213A] dark:text-[#FF9AA8]' : strong}`}>{x.code}</span>{x.label}
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Note" hint="optional">{(id) => <textarea id={id} rows={2} maxLength={500} className="field resize-none" value={t.note} onChange={(e) => set({ note: e.target.value })} />}</Field>

        {past.length > 0 && (
          <details>
            <summary className={`min-h-[44px] cursor-pointer py-2.5 text-[14px] font-semibold ${muted}`}>History ({past.length})</summary>
            <ul className="space-y-3 text-[14px]">{past.map((r) => <li key={r.id}><span className="font-semibold">{formatDate(dayOf(r.created_at), DATE)}</span><span className={`block ${muted}`}>{describe({ ...r, note: '' })}{r.note && `. “${r.note}”`}{r.by && `. ${r.by}`}</span></li>)}</ul>
          </details>
        )}
      </div>
      <div className="fixed bottom-0 right-0 w-full max-w-[460px] space-y-3 border-t border-line bg-white p-4 dark:border-[#26386A] dark:bg-[#111F42] sm:px-7">
        <Problem>{problem}</Problem>
        <Button className="w-full" busy={busy} disabled={!dirty} onClick={() => save(onClose)}>{dirty ? `Save tooth ${tooth}` : 'No changes yet'}</Button>
      </div>
    </Sheet>
  )
}

export default function ChartTab({ patientId, age, data, c }) {
  const { toast } = useAdmin()
  const teeth = currentTeeth(data.teeth)
  const usesChild = Object.keys(teeth).some((k) => k >= '50')
  const draft = c.drafts.tooth?.tooth
  const [chart, setChart] = useState(draft ? (draft >= '50' ? 'child' : 'adult') : age != null ? (age < 7 ? 'child' : 'adult') : usesChild && !Object.keys(teeth).some((k) => k < '50') ? 'child' : 'adult')
  const [open, setOpen] = useState(draft ?? null)
  const [busy, setBusy] = useState(false)
  const order = teethOf(chart)
  const get = (k) => teeth[k] ?? EMPTY
  const treat = Object.keys(teeth).filter((k) => needsTreatment(teeth[k])).sort()
  const braces = order.some((k) => get(k).bracket)

  // Wisdom teeth and teeth that aren't there don't get a bracket.
  async function toggleBraces() {
    const change = order.filter((k) => (braces ? get(k).bracket : hasSurfaces(get(k)) && get(k).condition === 'present' && !get(k).surgery && k[1] !== '8'))
    setBusy(true)
    try {
      await saveTeeth(patientId, change.map((k) => strip(k, { ...get(k), bracket: !braces })))
      await c.reload()
      toast(braces ? 'Brackets removed from the chart.' : 'Brackets added. Tap a tooth to change just that one.')
    } catch (e) { toast(errorText(e)); c.lost(e) }
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      {/* The treatment list sits beside the chart on wide screens (1280px+), and below it on iPads and phones */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
      <section className={`${panel} p-3 sm:p-6`} aria-labelledby="chart-h">
        <div className="mb-6 flex flex-wrap items-center gap-3 px-1">
          <div className="mr-auto"><h2 id="chart-h" className="text-[20px]">Dental chart</h2><p className={`text-[14px] ${muted}`}>Tap a tooth to update it.</p></div>
          <div className="grid grid-cols-2 rounded-xl bg-ice p-1 dark:bg-[#0A1430]" role="group" aria-label="Teeth">
            {[['adult', 'Adult'], ['child', 'Child']].map(([k, l]) => <button key={k} type="button" aria-pressed={chart === k} onClick={() => setChart(k)} className={`min-h-[40px] rounded-lg px-4 text-[14px] font-semibold ${ring} ${chart === k ? `bg-white shadow-sm dark:bg-brand ${strong}` : muted}`}>{l}</button>)}
          </div>
          <Button look="secondary" busy={busy} onClick={toggleBraces}>{braces ? 'Remove brackets' : 'Add brackets'}</Button>
        </div>
        <div className="mx-auto grid max-w-[1000px] gap-y-5 md:grid-cols-2 md:gap-y-0">
          {CHARTS[chart].map((row, q) => (
            <div key={QUADRANTS[q]} role="group" aria-label={QUADRANTS[q]} className={`flex flex-col border-line dark:border-[#26386A] ${q % 2 ? 'md:border-l md:pl-3' : 'md:pr-3'} ${q < 2 ? 'md:border-b md:pb-2' : 'md:flex-col-reverse md:pt-2'}`}>
              <p className={`px-1 text-[13px] font-medium ${q < 2 ? 'mb-2' : 'mb-2 md:mb-0 md:mt-2'} ${muted} ${q % 2 ? 'md:text-right' : ''}`}>{QUADRANTS[q]}</p>
              <div className={`flex ${q < 2 ? 'mt-auto' : 'md:mb-auto'} ${chart === 'child' ? 'mx-auto w-full max-w-[320px]' : ''}`}>{row.map((k) => <ToothButton key={k} tooth={k} t={get(k)} onOpen={() => setOpen(k)} />)}</div>
            </div>
          ))}
        </div>
        <div className={`mt-6 border-t border-line px-1 pt-4 text-[13px] dark:border-[#26386A] ${muted}`}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {Object.values(MARKS).map((m) => <li key={m.code} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />{m.label} ({m.code})</li>)}
          </ul>
          <details className="group mt-1">
            <summary className={`inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1 rounded [&::-webkit-details-marker]:hidden font-semibold underline-offset-4 hover:underline ${ring}`}>What the other codes mean<ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" /></summary>
            <ul className="grid grid-cols-2 gap-x-5 gap-y-2 pb-1 sm:grid-cols-3 lg:grid-cols-4">
              {[...Object.values(CONDITIONS).slice(1), ...Object.values(RESTORATIONS), ...Object.values(SURGERY), { code: 'RCT', label: 'Root canal' }].map((x) => <li key={x.code} className="flex gap-2"><strong className={`w-8 shrink-0 ${strong}`}>{x.code}</strong>{x.label}</li>)}
            </ul>
          </details>
        </div>
      </section>
      <PlanLists patientId={patientId} c={c} onTooth={(k) => { setChart(k >= '50' ? 'child' : 'adult'); setOpen(k) }} />
      </div>
      <section className={`${panel} p-5`} aria-labelledby="treat-h">
        <h2 id="treat-h" className="text-[20px]">Needs treatment{treat.length > 0 && ` (${treat.length})`}</h2>
        {!treat.length ? <p className={`mt-2 text-[14px] ${muted}`}>Nothing marked. Teeth with decay, for extraction or with a root fragment show up here.</p> : (
          <ul className="mt-3 divide-y divide-line dark:divide-[#26386A]">
            {treat.map((k) => <li key={k}><button type="button" onClick={() => { setChart(k >= '50' ? 'child' : 'adult'); setOpen(k) }} className={`flex min-h-[52px] w-full items-center gap-4 rounded-lg py-2 text-left hover:bg-cream dark:hover:bg-[#14295A] ${ring}`}><span className={`w-8 shrink-0 text-center font-display text-[18px] font-extrabold ${strong}`}>{k}</span><span className="min-w-0"><span className="block text-[15px] font-semibold">{describe(teeth[k])}</span><span className={`block text-[13px] ${muted}`}>{toothInfo(k).name}</span></span></button></li>)}
          </ul>
        )}
      </section>
      <ToothShades />
      {open && <ToothSheet patientId={patientId} order={order} tooth={open} teeth={teeth} log={data.teeth} c={c} onMove={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}
