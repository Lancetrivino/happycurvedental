import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Lock, Plus } from '../components/Icons'
import { formatDate, formatTime, fromDateKey } from '../lib/slots'
import { assignDentist, dayOf, deletePatient, errorText, getAlerts, getBalance, getPatient, isPhMobile, prettyPhone, savePatient } from './api'
import { useActions } from './appointments'
import ChartTab from './ChartTab'
import { Gate, useClinical } from './clinical'
import { peso } from './money'
import PaymentsTab from './PaymentsTab'
import PlansTab from './plans'
import { CHECKS, MedicalTab, NotesTab } from './RecordTabs'
import { Badge, Button, Contact, Field, Loading, muted, Note, PageTitle, panel, Problem, ring, Sheet, strong, useAdmin, useLive } from './ui'

const DATE = { month: 'long', day: 'numeric', year: 'numeric' }
const KEYS = ['first_name', 'last_name', 'phone', 'email', 'birthdate', 'sex', 'hmo', 'address', 'guardian_name', 'dentist_id']
const SEX = { female: 'Female', male: 'Male', other: 'Other', prefer_not_to_say: 'Prefer not to say' }

/** check(values) can return false to stop and show something first (children). */
export function PatientForm({ patient, check, submitLabel, onSaved, children }) {
  const { clinic, dentists } = useAdmin()
  const [v, setV] = useState(Object.fromEntries(KEYS.map((k) => [k, (k === 'phone' && patient ? prettyPhone(patient.phone) : patient?.[k]) ?? (k === 'dentist_id' && dentists.length === 1 ? dentists[0].id : '')])))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const field = (k, label, props = {}) => <Field label={label} value={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setProblem('') }} {...props} />
  async function submit(e) {
    e.preventDefault()
    if (!v.first_name.trim() || !v.last_name.trim()) return setProblem('Enter a first and last name.')
    if (!isPhMobile(v.phone)) return setProblem('Enter a Philippine mobile number, like 0917 123 4567.')
    if (v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) return setProblem('That email address doesn’t look right.')
    setBusy(true)
    try {
      if (check && !(await check(v))) return setBusy(false)
      onSaved(await savePatient(patient?.id, v, clinic))
    } catch (err) {
      setProblem(errorText(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-3">{field('first_name', 'First name')}{field('last_name', 'Last name')}</div>
      {field('phone', 'Mobile number', { type: 'tel', placeholder: '0917 123 4567' })}
      {field('email', 'Email', { type: 'email', hint: 'optional' })}
      <div className="grid grid-cols-2 gap-3">
        {field('birthdate', 'Birthdate', { type: 'date', hint: 'optional', max: dayOf() })}
        <Field label="Sex" hint="optional">{(id) => <select id={id} className="field" value={v.sex} onChange={(e) => setV({ ...v, sex: e.target.value })}><option value="">Not set</option>{Object.entries(SEX).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</Field>
      </div>
      {field('hmo', 'HMO', { hint: 'optional', maxLength: 80 })}
      {field('address', 'Address', { hint: 'optional', maxLength: 200 })}
      {field('guardian_name', 'Contact person', { hint: 'optional, for children or seniors', maxLength: 120 })}
      {!patient && dentists.length > 1 && <Field label="Dentist" hint="optional">{(id) => <select id={id} className="field" value={v.dentist_id} onChange={(e) => setV({ ...v, dentist_id: e.target.value })}><option value="">No dentist yet</option>{dentists.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field>}
      {children}
      <Problem>{problem}</Problem>
      <Button type="submit" className="w-full" busy={busy}>{submitLabel}</Button>
    </form>
  )
}

const age = (birthdate) => {
  const b = fromDateKey(birthdate), t = fromDateKey(dayOf())
  return t.getFullYear() - b.getFullYear() - (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate()) ? 1 : 0)
}

function DeleteSheet({ id, name, bookings, upcoming, onClose }) {
  const { toast, pending } = useAdmin()
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function remove() {
    setBusy(true)
    setProblem('')
    try {
      await deletePatient(id)
      toast(`${name} was deleted.`)
      pending.reload()
      nav('/admin/patients', { replace: true })
    } catch (e) {
      setProblem(errorText(e))
      setBusy(false)
    }
  }
  return (
    <Sheet title="Delete patient" onClose={() => !busy && onClose()}>
      <div className="space-y-4 text-[15px]">
        <p className="break-words"><strong className={strong}>{name}</strong> will be deleted{bookings > 0 && <>, along with <strong className={strong}>{bookings} booking{bookings > 1 && 's'}</strong></>}. This can’t be undone.</p>
        <p className={muted}>Use this for tests, duplicates and mistakes. Keep the record of anyone the clinic has treated.</p>
        {upcoming > 0 && <Note>They have {upcoming} confirmed upcoming visit{upcoming > 1 && 's'}. {upcoming > 1 ? 'Those times' : 'That time'} will be free again.</Note>}
        <Problem>{problem}</Problem>
        <div className="grid grid-cols-2 gap-3">
          <Button look="secondary" disabled={busy} onClick={onClose}>Keep patient</Button>
          <Button look="danger" busy={busy} onClick={remove}>Delete patient</Button>
        </div>
      </div>
    </Sheet>
  )
}

const TABS = [['', 'Overview'], ['chart', 'Dental chart'], ['medical', 'Medical history'], ['notes', 'Visit notes'], ['plans', 'Treatment plans'], ['payments', 'Payments']]
const FOR_STAFF = ['', 'plans', 'payments'] // the rest are for the dentist, with the PIN. Plans: everyone sees names and prices, only the dentist sees teeth.
const ALERTS = { allergy: 'Allergy', pregnancy: 'Pregnant', medical: 'Medical condition' }

/** Everyone sees that there's an alert. The details show only while the records are open. */
function AlertStrip({ flags, history }) {
  if (!flags?.length) return null
  const details = history && [history.allergies && `Allergic to: ${history.allergies}`, ...CHECKS.filter(([k]) => history[k]).map(([, l]) => l), history.medications && `Takes: ${history.medications}`].filter(Boolean)
  return (
    <div role="note" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-900 dark:bg-red-950/50 dark:text-red-100">
      <strong>{details ? 'Medical alert' : `Medical alert: ${flags.map((f) => ALERTS[f]).join(', ')}`}</strong>
      {details ? <ul className="mt-1 list-disc space-y-0.5 pl-5">{details.map((d) => <li key={d} className="break-words">{d}</li>)}</ul> : '. Ask the dentist before treatment.'}
    </div>
  )
}

export default function PatientPage() {
  const { id } = useParams()
  return <PatientRecord key={id} id={id} />
}

function PatientRecord({ id }) {
  const { toast, isDentist, clinic, dentists, dentistName } = useAdmin()
  const { data, error, reload } = useLive(() => getPatient(id), id)
  const act = useActions(reload)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [params, setParams] = useSearchParams()
  const tabs = TABS.filter(([k]) => isDentist || FOR_STAFF.includes(k))
  const tab = tabs.some(([k]) => k === params.get('tab')) ? params.get('tab') : ''
  const clinical = !FOR_STAFF.includes(tab)
  const alerts = useLive(() => getAlerts(id), `alerts ${id}`)
  const balance = useLive(() => getBalance(id), `balance ${id}`)
  const c = useClinical(id, clinical || (tab === 'plans' && isDentist))
  const back = <Link to="/admin/patients" className={`-ml-1 mb-2 inline-flex min-h-[44px] items-center gap-1 rounded pr-2 text-[14px] font-semibold hover:underline ${muted} ${ring}`}><ChevronLeft /> Patients</Link>
  if (error) return <>{back}<Problem>{errorText(error)}</Problem></>
  if (!data) return <>{back}<Loading className="h-72" /></>
  const p = data.patient
  if (!p) return <>{back}<p className={muted}>This patient record doesn’t exist.</p></>
  const now = new Date()
  const next = data.visits.filter((b) => b.startsAt > now && b.status === 'confirmed').reverse()
  const past = data.visits.filter((b) => !next.includes(b))
  const name = `${p.first_name} ${p.last_name}`
  const left = p.dentist_id && !dentists.some((d) => d.id === p.dentist_id)
  const setDentist = async (e) => {
    const to = e.target.value
    try { await assignDentist(p.id, to); toast(to ? `${name} is now with ${dentistName(to)}. Visits already booked stay the same.` : 'Dentist removed.') } catch (err) { toast(errorText(err)) }
    reload()
  }
  const details = [
    ['Mobile', prettyPhone(p.phone)], ['Email', p.email], ['Birthdate', p.birthdate && `${formatDate(p.birthdate, DATE)} (${age(p.birthdate)} years old)`], ['Sex', SEX[p.sex]],
    ['HMO', p.hmo], ['Address', p.address], ['Contact person', p.guardian_name], ['Patient since', formatDate(dayOf(p.created_at), DATE)],
  ]
  const list = (rows) => (
    <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>
      {rows.map((b) => (
        <li key={b.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3.5">
          <Link to={`/admin/schedule?day=${b.date}`} className={`w-[170px] rounded text-[15px] font-bold hover:underline ${strong} ${ring}`}>{formatDate(b.date, { month: 'short', day: 'numeric', year: 'numeric' })}<span className={`block text-[13px] font-normal ${muted}`}>{formatTime(b.time)}</span></Link>
          <span className="min-w-[140px] flex-1 text-[14px]">{b.service}</span><Badge status={b.status} />
        </li>
      ))}
    </ul>
  )
  return (
    <>
      {back}
      <PageTitle actions={<><Contact b={{ name, phone: p.phone, email: p.email }} /><Button onClick={() => act.open('add', { patient: p, time: '09:00' })}><Plus /> Book a visit</Button></>}>{name}</PageTitle>
      {balance.data > 0 && (
        <div role="note" className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-red-50 px-4 py-2 text-red-800 dark:bg-red-950/50 dark:text-red-200">
          <p className="py-1.5 text-[15px] font-bold">Unpaid balance: <span className="tabular-nums">{peso(balance.data)}</span></p>
          {tab !== 'payments' && <button type="button" onClick={() => setParams({ tab: 'payments' }, { replace: true })} className={`min-h-[44px] rounded text-[14px] font-semibold underline underline-offset-4 ${ring}`}>See payments</button>}
        </div>
      )}
      <AlertStrip flags={alerts.data} history={c.state === 'open' ? c.data.history : null} />
      <div className="mb-6 flex items-center gap-2 border-b border-line dark:border-[#26386A]">
        <nav aria-label="Patient record" className="-mb-px flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map(([k, l]) => <button key={l} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => setParams(k ? { tab: k } : {}, { replace: true })} className={`min-h-[48px] shrink-0 border-b-[3px] px-3.5 text-[15px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${tab === k ? `border-sparkle ${strong}` : `border-transparent hover:text-navy dark:hover:text-white ${muted}`}`}>{l}</button>)}
        </nav>
        {c.state === 'open' && <Button look="quiet" className="shrink-0 !px-3" aria-label="Lock records" title="Lock records" onClick={c.lockNow}><Lock /><span className="hidden sm:inline">Lock</span></Button>}
      </div>
      {tab === 'payments' ? <PaymentsTab patientId={id} name={name} onChange={balance.reload} />
        : tab === 'plans' ? <PlansTab patientId={id} dentistId={p.dentist_id} c={c} onMoney={balance.reload} />
        : clinical ? (
        <Gate c={c}>
          {(records) => tab === 'chart' ? <ChartTab patientId={id} age={p.birthdate ? age(p.birthdate) : null} data={records} c={c} />
            : tab === 'medical' ? <MedicalTab key={records.history?.updated_at ?? 'new'} patientId={id} data={records} c={c} sex={p.sex} onSaved={alerts.reload} />
            : <NotesTab patientId={id} data={records} c={c} />}
        </Gate>
      ) : (
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <section aria-label="Details" className={`${panel} p-5`}>
            {(clinic.dentists.length > 1 || !p.dentist_id) && (
              <div className="mb-5 border-b border-line pb-5 dark:border-[#26386A]"><Field label="Assigned dentist">{(fid) => (
                <select id={fid} className="field" value={p.dentist_id ?? ''} onChange={setDentist}>
                  <option value="">No dentist yet</option>
                  {dentists.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  {left && <option value={p.dentist_id}>{dentistName(p.dentist_id)} (left)</option>}
                </select>)}</Field></div>
            )}
            <dl className="space-y-3.5">{details.map(([k, val]) => <div key={k}><dt className={`text-[13px] ${muted}`}>{k}</dt><dd className="break-words text-[15px]">{val || <span className={muted}>Not added</span>}</dd></div>)}</dl>
            <Button look="secondary" className="mt-5 w-full" onClick={() => setEditing(true)}>Edit details</Button>
            {isDentist && <Button look="quiet" className="mt-2 w-full !text-red-700 dark:!text-red-300" onClick={() => setDeleting(true)}>Delete patient</Button>}
          </section>
          <div className="min-w-0 space-y-6">
            <section><h2 className="mb-3 text-[20px]">Coming up</h2>{next.length ? list(next) : <p className={`${panel} px-5 py-5 text-[14px] ${muted}`}>No upcoming visits.</p>}</section>
            {past.length > 0 && <section><h2 className="mb-3 text-[20px]">History</h2>{list(past)}</section>}
          </div>
        </div>
      )}
      {editing && <Sheet title="Edit details" onClose={() => setEditing(false)}><PatientForm patient={p} submitLabel="Save details" onSaved={() => { setEditing(false); toast('Details saved.'); reload() }} /></Sheet>}
      {deleting && <DeleteSheet id={p.id} name={name} bookings={data.visits.length} upcoming={next.length} onClose={() => setDeleting(false)} />}
      {act.sheet}
    </>
  )
}
