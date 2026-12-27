// Side panels: approve, decline or cancel, change time, and add a patient to the schedule.
import { useEffect, useState } from 'react'
import { manilaToday } from '../lib/adminTools'
import { formatDate, formatTime } from '../lib/slots'
import { busyText, DentistPicker } from './dentists'
import { addBooking, approve, emailPatient, errorText, getMatches, getUsualDentists, isPhMobile, move, prettyPhone, setStatus, timeOf } from './api'
import { Button, Field, Loading, muted, Note, Problem, Sheet, strong, useAdmin } from './ui'

const LONG = { weekday: 'long', month: 'long', day: 'numeric' }
export const LENGTHS = [30, 45, 60, 90, 120, 150, 180, 240]
export const lengthText = (m) => {
  const h = Math.floor(m / 60)
  return [h && `${h} hour${h > 1 ? 's' : ''}`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ')
}
export const LengthSelect = ({ id, value, onChange }) => (
  <select id={id} className="field" value={value} onChange={(e) => onChange(Number(e.target.value))}>
    {[...new Set([...LENGTHS, value])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{lengthText(m)}</option>)}
  </select>
)
const picked = (on) => `rounded-xl ring-1 ring-inset transition-colors ${on ? 'bg-ice ring-2 ring-brand dark:bg-[#14295A] dark:ring-sparkle' : 'ring-line hover:bg-cream dark:ring-[#3A4F88] dark:hover:bg-[#14295A]/60'}`

function Summary({ b }) {
  return (
    <div className="mb-5 border-b border-line pb-5 dark:border-[#26386A]">
      <p className={`text-[17px] font-bold ${strong}`}>{b.who}</p>
      <p className="mt-0.5 text-[15px]">{formatDate(b.date, LONG)}, {formatTime(b.time)}</p>
      <p className={`mt-0.5 text-[14px] ${muted}`}>{b.service}</p>
    </div>
  )
}

/** value: undefined = not chosen yet, null = new patient, id = existing patient */
export function PatientPicker({ matches, value, onChange }) {
  const row = (key, on, pick, title, sub) => (
    <label key={key} className={`flex min-h-[60px] cursor-pointer items-center gap-3 px-4 py-2.5 ${picked(on)}`}>
      <input type="radio" name="patient" className="h-5 w-5 shrink-0 accent-brand" checked={on} onChange={pick} />
      <span><span className="block text-[15px] font-semibold">{title}</span><span className={`block text-[13px] ${muted}`}>{sub}</span></span>
    </label>
  )
  return (
    <fieldset>
      <legend className="mb-2 text-[15px] font-bold">Is this one of your patients?</legend>
      <div className="space-y-2">
        {matches.map((m) => row(m.patient_id, value === m.patient_id, () => onChange(m.patient_id), `Yes, ${m.full_name}`, prettyPhone(m.phone)))}
        {row('new', value === null, () => onChange(null), 'No, this is a new patient', 'Creates a new record')}
      </div>
    </fieldset>
  )
}

const splitName = (n) => {
  const p = n.trim().split(/\s+/)
  return p.length < 2 ? [n.trim(), ''] : [p.slice(0, -1).join(' '), p.at(-1)]
}

export function ApproveSheet({ b, onClose, onDone }) {
  const { clinic, dentists, dentistName } = useAdmin()
  const [dentist, setDentist] = useState(b.dentistId)
  const [usual, setUsual] = useState({})
  const [name, setName] = useState(splitName(b.who))
  const [matches, setMatches] = useState()
  const [choice, setChoice] = useState()
  const [minutes, setMinutes] = useState(b.minutes)
  const [email, setEmail] = useState(Boolean(b.email))
  const [busySlot, setBusySlot] = useState('') // why the time can't be used, or ''
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const load = () => {
    setProblem('')
    getMatches(clinic.clinicId, b.who, b.phone).then(async (m) => {
      if (m.length && dentists.length > 1) setUsual(await getUsualDentists(m.map((x) => x.patient_id)))
      setMatches(m)
    }).catch((e) => setProblem(errorText(e)))
  }
  useEffect(load, []) // eslint-disable-line react-hooks/exhaustive-deps
  const patient = matches?.length ? choice : null

  async function submit() {
    if (patient === undefined) return setProblem('Choose whether this is one of your patients.')
    if (patient === null && !(name[0].trim() && name[1].trim())) return setProblem('Enter a first and last name.')
    if (dentists.length > 1 && !dentist) return setProblem('Choose a dentist.')
    setBusy(true)
    setProblem('')
    try {
      if (minutes !== b.minutes || (dentist && dentist !== b.dentistId)) await move(b.id, b.date, b.time, minutes, Boolean(busySlot), dentist)
      await approve(b.id, patient, ...name)
      onDone(`${b.who} is confirmed. ${email ? await emailPatient(clinic.clinicId, b, 'confirmed') : 'Please call or text to let them know.'}`)
    } catch (e) {
      const why = busyText(e.message, dentistName(dentist))
      if (why) setBusySlot(why)
      else setProblem(errorText(e))
      setBusy(false)
    }
  }
  return (
    <Sheet title="Approve booking" onClose={onClose}>
      <Summary b={b} />
      <div className="space-y-5">
        {!matches ? problem ? <Button look="secondary" onClick={load}>Try again</Button> : <Loading className="h-28" /> : (
          <>
            {matches.length > 0 && <PatientPicker matches={matches} value={choice} onChange={(v) => { setChoice(v); setDentist(b.dentistId); setBusySlot(''); setProblem('') }} />}
            {patient === null && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="First name" value={name[0]} onChange={(e) => setName([e.target.value, name[1]])} />
                <Field label="Last name" value={name[1]} onChange={(e) => setName([name[0], e.target.value])} />
              </div>
            )}
            <Field label="How long will it take?">{(id) => <LengthSelect id={id} value={minutes} onChange={(m) => { setMinutes(m); setBusySlot('') }} />}</Field>
            {patient !== undefined && <DentistPicker value={dentist} usual={usual[patient]} onChange={(d) => { setDentist(d); setBusySlot(''); setProblem('') }} day={b.date} time={b.time} minutes={minutes} except={b.id} />}
            {b.email && (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Email {b.name.split(' ')[0]} that it’s confirmed
              </label>
            )}
            {busySlot && <Note>{minutes !== b.minutes ? `That length runs into another appointment. ${busySlot}` : busySlot} Change it, or approve it anyway.</Note>}
          </>
        )}
        <Problem>{problem}</Problem>
        <Button className="w-full" busy={busy} disabled={!matches} onClick={submit}>{busySlot ? 'Approve anyway' : 'Approve booking'}</Button>
      </div>
    </Sheet>
  )
}

const REASONS = ['That time is no longer available.', 'The dentist isn’t available that day.', 'We couldn’t reach you to confirm.', 'You asked us to cancel.']

/** Declines a request, or cancels a confirmed appointment. */
export function DeclineSheet({ b, onClose, onDone }) {
  const { clinic } = useAdmin()
  const request = b.status === 'pending'
  const [reason, setReason] = useState('')
  const [email, setEmail] = useState(Boolean(b.email))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function submit() {
    const r = reason.trim()
    if (!r) return setProblem('Choose or type a reason.')
    setBusy(true)
    setProblem('')
    try {
      await setStatus(b.id, b.status, 'cancelled', r)
      onDone(`${request ? 'Request declined.' : 'Appointment cancelled.'} ${email ? await emailPatient(clinic.clinicId, b, request ? 'declined' : 'cancelled', r) : 'Please call or text to let them know.'}`)
    } catch (e) {
      setProblem(errorText(e))
      setBusy(false)
    }
  }
  return (
    <Sheet title={request ? 'Decline request' : 'Cancel appointment'} onClose={onClose}>
      <Summary b={b} />
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-[15px] font-bold">Why?</legend>
          <div className="space-y-2">
            {REASONS.map((r) => <button key={r} type="button" aria-pressed={reason === r} onClick={() => { setReason(r); setProblem('') }} className={`block min-h-[48px] w-full px-4 text-left text-[15px] ${picked(reason === r)}`}>{r}</button>)}
          </div>
        </fieldset>
        <Field label="Or type a reason" maxLength={200} value={REASONS.includes(reason) ? '' : reason} onChange={(e) => { setReason(e.target.value); setProblem('') }} />
        {b.email && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-brand" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Email {b.name.split(' ')[0]} with this reason
          </label>
        )}
        <Problem>{problem}</Problem>
        <Button look="danger" className="w-full" busy={busy} onClick={submit}>{request ? 'Decline request' : 'Cancel appointment'}</Button>
      </div>
    </Sheet>
  )
}

export function MoveSheet({ b, onClose, onDone }) {
  const { dentists, dentistName } = useAdmin()
  const many = dentists.length > 1
  const today = manilaToday()
  const [v, setV] = useState({ date: b.date, time: b.time, minutes: b.minutes, dentist: b.dentistId })
  const [full, setFull] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (p) => { setV({ ...v, ...p }); setFull(''); setProblem('') }
  async function submit(e) {
    e.preventDefault()
    if (!v.date || !v.time) return setProblem('Choose a date and time.')
    setBusy(true)
    try {
      await move(b.id, v.date, v.time, v.minutes, Boolean(full), v.dentist)
      onDone(`${b.who} is now on ${formatDate(v.date)}, ${formatTime(v.time)}${many && v.dentist ? ` with ${dentistName(v.dentist)}` : ''}. ${v.date !== b.date || v.time !== b.time ? 'Please call or text to let them know.' : ''}`, v.date)
    } catch (err) {
      const why = busyText(err.message, dentistName(v.dentist))
      if (why) setFull(why)
      else setProblem(errorText(err))
      setBusy(false)
    }
  }
  return (
    <Sheet title={many ? 'Change time or dentist' : 'Change time'} onClose={onClose}>
      <Summary b={b} />
      <form onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" type="date" min={b.date < today ? b.date : today} value={v.date} onChange={(e) => set({ date: e.target.value })} />
          <Field label="Time" type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} />
        </div>
        <Field label="Length">{(id) => <LengthSelect id={id} value={v.minutes} onChange={(minutes) => set({ minutes })} />}</Field>
        <DentistPicker value={v.dentist} onChange={(dentist) => set({ dentist })} day={v.date} time={v.time} minutes={v.minutes} except={b.id} />
        {full && <Note>{full} Choose another time, or save it anyway.</Note>}
        <Problem>{problem}</Problem>
        <Button type="submit" className="w-full" busy={busy}>{full ? 'Save anyway' : many ? 'Save changes' : 'Save new time'}</Button>
      </form>
    </Sheet>
  )
}

/** Walk-in or phone booking. Pass `patient` to skip the name and number. */
export function AddSheet({ day, time, patient, dentist, onClose, onDone }) {
  const { clinic, dentists, dentistName } = useAdmin()
  const [usual, setUsual] = useState({})
  const today = manilaToday()
  const start = !day || day < today ? today : day
  const [v, setV] = useState({
    source: start === today && !time ? 'walk_in' : 'phone', first: '', last: '', phone: '', service: '',
    date: start, time: time ?? (start === today ? timeOf() : '09:00'), consent: false, dentist: dentist ?? null,
  })
  const [matches, setMatches] = useState()
  const [choice, setChoice] = useState()
  const [full, setFull] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (p) => {
    setV({ ...v, ...p })
    setFull('')
    setProblem('')
    if ('first' in p || 'last' in p || 'phone' in p) { setMatches(undefined); setChoice(undefined) }
  }

  async function submit(e) {
    e.preventDefault()
    if (!patient) {
      if (!v.first.trim() || !v.last.trim()) return setProblem('Enter a first and last name.')
      if (!isPhMobile(v.phone)) return setProblem('Enter a Philippine mobile number, like 0917 123 4567.')
    }
    if (!v.service) return setProblem('Choose a service.')
    if (!v.date || !v.time) return setProblem('Choose a date and time.')
    if (dentists.length > 1 && !v.dentist) return setProblem('Choose a dentist.')
    if (!v.consent) return setProblem('The patient needs to agree to the privacy policy first.')
    setBusy(true)
    setProblem('')
    try {
      let who = patient?.id ?? choice
      if (!patient && !matches) {
        const m = await getMatches(clinic.clinicId, `${v.first} ${v.last}`, v.phone)
        if (m.length && dentists.length > 1) setUsual(await getUsualDentists(m.map((x) => x.patient_id)))
        setMatches(m)
        if (m.length) return setBusy(false) // staff choose first
        who = null
      } else if (!patient && !matches.length) who = null
      if (who === undefined) { setBusy(false); return setProblem('Choose whether this is one of your patients.') }
      await addBooking(clinic.branchId, { ...v, patient: who }, Boolean(full))
      onDone(`${patient ? `${patient.first_name} ${patient.last_name}` : `${v.first.trim()} ${v.last.trim()}`} is on the schedule for ${formatDate(v.date)}, ${formatTime(v.time)}${dentists.length > 1 ? ` with ${dentistName(v.dentist)}` : ''}.`, v.date)
    } catch (err) {
      const why = busyText(err.message, dentistName(v.dentist))
      if (why) setFull(why)
      else setProblem(errorText(err))
      setBusy(false)
    }
  }
  return (
    <Sheet title={patient ? `Book ${patient.first_name}` : 'Add to schedule'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="How did they book?">
          {[['walk_in', 'Walk-in'], ['phone', 'Phone or message']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={v.source === k} onClick={() => set({ source: k })} className={`min-h-[48px] text-[15px] font-semibold ${picked(v.source === k)}`}>{l}</button>
          ))}
        </div>
        {!patient && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name" value={v.first} onChange={(e) => set({ first: e.target.value })} />
              <Field label="Last name" value={v.last} onChange={(e) => set({ last: e.target.value })} />
            </div>
            <Field label="Mobile number" type="tel" placeholder="0917 123 4567" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
          </>
        )}
        <Field label="Service">
          {(id) => (
            <select id={id} className="field" value={v.service} onChange={(e) => set({ service: e.target.value })}>
              <option value="">Choose a service</option>
              {clinic.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" type="date" min={today} value={v.date} onChange={(e) => set({ date: e.target.value })} />
          <Field label="Time" type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} />
        </div>
        <DentistPicker value={v.dentist} usual={patient?.dentist_id} onChange={(d) => set({ dentist: d })} day={v.date} time={v.time} minutes={clinic.services.find((x) => x.id === v.service)?.duration_min ?? 60} />
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" checked={v.consent} onChange={(e) => set({ consent: e.target.checked })} />
          The patient agreed to the clinic’s privacy policy.
        </label>
        {matches?.length > 0 && <PatientPicker matches={matches} value={choice} onChange={(x) => { setChoice(x); setProblem('') }} />}
        {usual[choice] && usual[choice] !== v.dentist && <Note>Their usual dentist is {dentistName(usual[choice])}.</Note>}
        {full && <Note>{full} Change it, or add this patient anyway.</Note>}
        <Problem>{problem}</Problem>
        <Button type="submit" className="w-full" busy={busy}>{full ? 'Add anyway' : 'Add to schedule'}</Button>
      </form>
    </Sheet>
  )
}
