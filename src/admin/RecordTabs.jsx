// Medical history and visit notes.
import { useState } from 'react'
import { Plus } from '../components/Icons'
import { formatDate } from '../lib/slots'
import { dayOf, errorText, saveMedicalHistory, saveVisitNote } from './api'
import { Button, Field, muted, panel, Problem, strong, useAdmin } from './ui'

const DATE = { month: 'long', day: 'numeric', year: 'numeric' }
export const CHECKS = [
  ['hypertension', 'High blood pressure'], ['diabetes', 'Diabetes'], ['heart_condition', 'Heart condition'],
  ['bleeding_disorder', 'Bleeding disorder'], ['asthma', 'Asthma'], ['pregnant', 'Pregnant'],
]
const Area = ({ label, hint, value, onChange, rows = 3, ...props }) => <Field label={label} hint={hint}>{(id) => <textarea id={id} rows={rows} className="field resize-y" value={value} onChange={(e) => onChange(e.target.value)} {...props} />}</Field>

export function MedicalTab({ patientId, data, c, sex, onSaved }) {
  const { toast } = useAdmin()
  const h = data.history
  const clean = { ...Object.fromEntries(CHECKS.map(([k]) => [k, Boolean(h?.[k])])), no_allergies: Boolean(h?.no_allergies), allergies: h?.allergies ?? '', medications: h?.medications ?? '', other_notes: h?.other_notes ?? '' }
  const [v, setValue] = useState(c.drafts.medical ?? clean)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const dirty = JSON.stringify(v) !== JSON.stringify(clean)
  const set = (p) => { const next = { ...v, ...p }; setValue(next); c.drafts.medical = next; setProblem('') }
  async function save(e) {
    e.preventDefault()
    if (!v.no_allergies && !v.allergies.trim()) return setProblem('List the allergies, or tick “No known allergies”.')
    setBusy(true)
    try {
      await saveMedicalHistory(patientId, v)
      delete c.drafts.medical
      toast('Medical history saved.')
      onSaved()
      await c.reload()
    } catch (err) { setProblem(errorText(err)); c.lost(err) }
    setBusy(false)
  }
  const box = (k, label) => (
    <label key={k} className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium ring-1 ring-inset ring-line hover:bg-cream has-[:checked]:bg-ice has-[:checked]:ring-2 has-[:checked]:ring-brand dark:ring-[#3A4F88] dark:hover:bg-[#14295A]/60 dark:has-[:checked]:bg-[#14295A] dark:has-[:checked]:ring-sparkle">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" checked={v[k]} onChange={(e) => set({ [k]: e.target.checked })} />{label}
    </label>
  )
  return (
    <form onSubmit={save} noValidate className={`${panel} max-w-3xl space-y-6 p-5 sm:p-6`}>
      <div>
        <h2 className="text-[20px]">Medical history</h2>
        <p className={`mt-1 text-[14px] ${muted}`}>{h ? `Last updated ${formatDate(dayOf(h.updated_at), DATE)}${h.updated_by ? ` by ${h.updated_by}` : ''}. Check it at every visit.` : 'Not filled in yet. Ask the patient before treatment.'}</p>
      </div>
      <fieldset><legend className="mb-2.5 text-[15px] font-bold">Does the patient have any of these?</legend><div className="grid gap-2 sm:grid-cols-2">{CHECKS.filter(([k]) => k !== 'pregnant' || sex !== 'male' || v.pregnant).map(([k, l]) => box(k, l))}</div></fieldset>
      <fieldset className="space-y-3"><legend className="mb-2.5 text-[15px] font-bold">Allergies</legend>
        {box('no_allergies', 'No known allergies')}
        {!v.no_allergies && <Area label="What are they allergic to, and what happens?" maxLength={1000} rows={2} value={v.allergies} onChange={(allergies) => set({ allergies })} placeholder="e.g. Penicillin: rash" />}
      </fieldset>
      <Area label="Medicines they take" hint="with dose if known" maxLength={1000} value={v.medications} onChange={(medications) => set({ medications })} />
      <Area label="Other conditions, operations or notes" maxLength={2000} value={v.other_notes} onChange={(other_notes) => set({ other_notes })} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} disabled={!dirty}>Save medical history</Button>
        {dirty && <><Button look="quiet" disabled={busy} onClick={() => { setValue(clean); delete c.drafts.medical; setProblem('') }}>Undo changes</Button><span className={`text-[14px] ${muted}`}>Not saved yet</span></>}
      </div>
    </form>
  )
}

const PARTS = [
  ['subjective', 'What the patient said', 'e.g. Pain on the lower left for 3 days'],
  ['objective', 'What you found', 'e.g. Deep decay on 36, tender to touch'],
  ['assessment', 'Diagnosis', ''],
  ['plan', 'Treatment done and next steps', ''],
]
function NoteForm({ patientId, note, c, onClose }) {
  const { toast } = useAdmin()
  const key = `note ${note?.id ?? 'new'}`
  const [v, setValue] = useState(c.drafts[key] ?? { day: note?.day ?? dayOf(), ...Object.fromEntries(PARTS.map(([k]) => [k, note?.[k] ?? ''])) })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (p) => { const next = { ...v, ...p }; setValue(next); c.drafts[key] = next; setProblem('') }
  const done = () => { delete c.drafts[key]; onClose() }
  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await saveVisitNote(patientId, note?.id ?? null, v)
      await c.reload()
      toast('Visit note saved.')
      done()
    } catch (err) { setProblem(errorText(err)); setBusy(false); c.lost(err) }
  }
  return (
    <form onSubmit={save} noValidate className={`${panel} space-y-4 p-5 sm:p-6`}>
      <h3 className="text-[18px]">{note ? 'Correct this note' : 'New visit note'}</h3>
      <Field label="Visit date" type="date" className="max-w-[200px]" max={dayOf()} value={v.day} onChange={(e) => set({ day: e.target.value })} />
      <div className="grid gap-4 md:grid-cols-2">{PARTS.map(([k, l, placeholder]) => <Area key={k} label={l} maxLength={4000} rows={4} placeholder={placeholder} value={v[k]} onChange={(x) => set({ [k]: x })} />)}</div>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2"><Button type="submit" busy={busy}>Save note</Button><Button look="quiet" disabled={busy} onClick={() => { if (!c.drafts[key] || window.confirm('Close without saving this note?')) done() }}>Cancel</Button></div>
    </form>
  )
}

export function NotesTab({ patientId, data, c }) {
  const draft = Object.keys(c.drafts).find((k) => k.startsWith('note '))?.slice(5)
  const [editing, setEditing] = useState(draft ?? null) // 'new', a note id, or null
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[20px]">Visit notes</h2><p className={`text-[14px] ${muted}`}>You can correct your own note for 24 hours. After that, add a new one.</p></div>
        {!editing && <Button onClick={() => setEditing('new')}><Plus /> New note</Button>}
      </div>
      {editing === 'new' && <NoteForm patientId={patientId} c={c} onClose={() => setEditing(null)} />}
      {!data.notes.length && editing !== 'new' && <p className={`${panel} px-5 py-10 text-center text-[15px] ${muted}`}>No visit notes yet.</p>}
      {data.notes.map((n) => editing === n.id ? <NoteForm key={n.id} patientId={patientId} note={n} c={c} onClose={() => setEditing(null)} /> : (
        <article key={n.id} className={`${panel} p-5 sm:p-6`}>
          <div className="flex items-start justify-between gap-3">
            <div><h3 className="text-[18px]">{formatDate(n.day, DATE)}</h3><p className={`text-[13px] ${muted}`}>{n.by}</p></div>
            {n.editable && !editing && <Button look="quiet" onClick={() => setEditing(n.id)}>Correct</Button>}
          </div>
          <dl className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2">{PARTS.filter(([k]) => n[k]).map(([k, l]) => <div key={k}><dt className={`text-[13px] font-semibold ${strong}`}>{l}</dt><dd className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-relaxed">{n[k]}</dd></div>)}</dl>
        </article>
      ))}
    </div>
  )
}
