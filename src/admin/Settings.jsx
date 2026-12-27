import { useEffect, useState } from 'react'
import { addDays } from '../lib/adminTools'
import { formatDate, formatTime } from '../lib/slots'
import { PinForm } from './clinical'
import { addClosed, addStaff, dayOf, errorText, getClosed, getStaff, hasPin, removeClosed, saveHours, saveService, setPassword, setStaffActive, timeOf, toISO } from './api'
import { LengthSelect } from './sheets'
import { Button, Field, Loading, muted, PageTitle, panel, Problem, useAdmin, useLive } from './ui'

const Section = ({ title, text, children }) => (
  <section className={`${panel} p-5 sm:p-6`}>
    <h2 className="text-[20px]">{title}</h2>
    <p className={`mb-5 mt-1 text-[14px] ${muted}`}>{text}</p>
    {children}
  </section>
)
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const EMPTY = { who: '', from: '', to: '', start: '', end: '', reason: '' }

function closedLabel(b) {
  const day = (d) => formatDate(dayOf(d))
  if (timeOf(b.starts_at) === '00:00' && timeOf(b.ends_at) === '00:00') {
    const last = new Date(new Date(b.ends_at) - 1)
    return dayOf(last) === dayOf(b.starts_at) ? day(b.starts_at) : `${day(b.starts_at)} to ${day(last)}`
  }
  const same = dayOf(b.starts_at) === dayOf(b.ends_at)
  return `${day(b.starts_at)}, ${formatTime(timeOf(b.starts_at))} to ${same ? '' : `${day(b.ends_at)}, `}${formatTime(timeOf(b.ends_at))}`
}

function DaysOff() {
  const { clinic, dentists, dentistName, toast } = useAdmin()
  const [v, setV] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { data, reload } = useLive(() => getClosed(clinic.branchId, new Date().toISOString()), 'closed')
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setProblem('') }
  async function add(e) {
    e.preventDefault()
    const to = v.to || v.from
    if (!v.from || to < v.from) return setProblem('Choose a start date, and an end date that isn’t earlier.')
    if (Boolean(v.start) !== Boolean(v.end)) return setProblem('Fill in both times, or leave both empty to close the whole day.')
    const starts = toISO(v.from, v.start || '00:00')
    const ends = v.end ? toISO(to, v.end) : toISO(addDays(to, 1))
    if (ends <= starts) return setProblem('The end must be after the start.')
    setBusy(true)
    try {
      const n = await addClosed(clinic.branchId, starts, ends, v.reason.trim(), v.who)
      toast(n ? `Closed. ${n} booking${n > 1 ? 's are' : ' is'} still in that time, so please contact ${n > 1 ? 'those patients' : 'that patient'}.` : v.who ? `${dentistName(v.who)} is off at that time.` : 'Closed for website bookings.')
      setV(EMPTY)
      reload()
    } catch (err) { setProblem(errorText(err)) }
    setBusy(false)
  }
  const reopen = async (id) => {
    try { await removeClosed(id); toast('Open for bookings again.') } catch (e) { toast(errorText(e)) }
    reload()
  }
  return (
    <Section title="Days off" text="Close whole days or just a few hours. Patients can’t book these times on the website.">
      <form onSubmit={add} noValidate className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {dentists.length > 1 && <Field label="Who is off?" className="col-span-2 md:col-span-4">{(id) => <select id={id} className="field" value={v.who} onChange={set('who')}><option value="">The whole clinic</option>{dentists.map((d) => <option key={d.id} value={d.id}>{d.name} only</option>)}</select>}</Field>}
        <Field label="From" type="date" min={dayOf()} value={v.from} onChange={set('from')} />
        <Field label="Until" hint="optional" type="date" min={v.from || dayOf()} value={v.to} onChange={set('to')} />
        <Field label="Start time" hint="optional" type="time" value={v.start} onChange={set('start')} />
        <Field label="End time" hint="optional" type="time" value={v.end} onChange={set('end')} />
        <Field className="col-span-2 md:col-span-3" label="Reason" hint="optional" placeholder="Holiday" maxLength={100} value={v.reason} onChange={set('reason')} />
        <Button type="submit" busy={busy} className="col-span-2 min-h-[48px] self-end md:col-span-1">Close these times</Button>
      </form>
      {problem && <div className="mt-3"><Problem>{problem}</Problem></div>}
      {data?.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-t border-line dark:divide-[#26386A] dark:border-[#26386A]">
          {data.map((b) => <li key={b.id} className="flex items-center justify-between gap-3 py-2 text-[15px]"><span><span className="font-semibold">{closedLabel(b)}</span>{(b.dentist_id || b.reason) && <span className={`block text-[13px] ${muted}`}>{[b.dentist_id && `${dentistName(b.dentist_id)} only`, b.reason].filter(Boolean).join(', ')}</span>}</span><Button look="quiet" aria-label={`Reopen ${closedLabel(b)}`} onClick={() => reopen(b.id)}>Reopen</Button></li>)}
        </ul>
      )}
    </Section>
  )
}

function Hours() {
  const { clinic, reloadClinic, toast } = useAdmin()
  const [rows, setRows] = useState([])
  const [chairs, setChairs] = useState(1)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    setChairs(Math.max(1, ...clinic.hours.map((h) => h.capacity)))
    setRows(DAYS.map((_, i) => {
      const h = clinic.hours.find((x) => x.weekday === i)
      return { id: h?.id, open: Boolean(h), opens: h?.opens.slice(0, 5) ?? '09:00', closes: h?.closes.slice(0, 5) ?? '18:00' }
    }))
  }, [clinic.hours])
  const edit = (i, p) => { setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r))); setProblem('') }
  async function save() {
    if (rows.some((r) => r.open && !(r.opens && r.closes > r.opens))) return setProblem('Closing time must be later than opening time.')
    setBusy(true)
    try { await saveHours(clinic.branchId, rows, clinic.hours[0], chairs); toast('Opening hours saved.') } catch (e) { setProblem(errorText(e)) }
    await reloadClinic()
    setBusy(false)
  }
  const time = (i, k, label) => <input type="time" aria-label={`${DAYS[i]} ${label}`} className="field !w-[136px] !px-3 !py-2.5" value={rows[i][k]} onChange={(e) => edit(i, { [k]: e.target.value })} />
  return (
    <Section title="Opening hours" text="The website only offers times inside these hours. The hours written on the website’s Contact section are changed separately.">
      <ul className="space-y-2">
        {rows.length > 0 && [1, 2, 3, 4, 5, 6, 0].map((i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <label className="flex min-h-[44px] w-36 cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="h-5 w-5 accent-brand" checked={rows[i].open} onChange={(e) => edit(i, { open: e.target.checked })} />{DAYS[i]}</label>
            {rows[i].open ? <span className="flex items-center gap-2">{time(i, 'opens', 'opens')}<span className={muted}>to</span>{time(i, 'closes', 'closes')}</span> : <span className={muted}>Closed</span>}
          </li>
        ))}
      </ul>
      <Field label="Dental chairs" className="mt-5 max-w-[240px]">{(id) => <select id={id} className="field" value={chairs} onChange={(e) => setChairs(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select>}</Field>
      <p className={`mt-2 text-[13px] ${muted}`}>Patients can book the same time as long as a dentist and a chair are both free.</p>
      {problem && <div className="mt-3"><Problem>{problem}</Problem></div>}
      <Button className="mt-5" busy={busy} onClick={save}>Save hours</Button>
    </Section>
  )
}

function Services() {
  const { clinic, reloadClinic, toast } = useAdmin()
  const save = async (s, values) => {
    try { await saveService(s.id, values); toast(`${s.name} saved.`) } catch (e) { toast(errorText(e)) }
    reloadClinic()
  }
  const price = (s) => (e) => {
    const raw = e.target.value.trim()
    const n = raw === '' ? null : Number(raw)
    if (n !== null && !(n >= 0)) return
    if (n !== (s.price_from == null ? null : Number(s.price_from))) save(s, { price_from: n })
  }
  return (
    <Section title="Services and prices" text="Prices show on the website as “Starts at”. Leave a price empty to show “Ask us for pricing”. Changes save by themselves.">
      <ul className="divide-y divide-line dark:divide-[#26386A]">
        {clinic.services.map((s) => (
          <li key={s.id} className="flex flex-wrap items-end gap-3 py-3">
            <p className="min-w-full flex-1 self-center text-[15px] font-semibold sm:min-w-0">{s.name}</p>
            <Field label="Price from (₱)" className="w-[130px]" type="number" min={0} inputMode="numeric" defaultValue={s.price_from ?? ''} onBlur={price(s)} />
            <Field label="Usual length" className="w-[150px]">{(id) => <LengthSelect id={id} value={s.duration_min} onChange={(m) => save(s, { duration_min: m })} />}</Field>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Team() {
  const { me, toast, reloadClinic } = useAdmin()
  const [v, setV] = useState({ name: '', email: '', password: '', role: 'dentist' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { data, reload } = useLive(getStaff, 'staff')
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setProblem('') }
  async function add(e) {
    e.preventDefault()
    if (!v.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) return setProblem('Enter their name and email.')
    if (v.password.length < 8) return setProblem('The password needs at least 8 characters.')
    setBusy(true)
    try {
      const r = await addStaff(v)
      toast(`${v.name.trim()} can now sign in.${r?.existed ? ' They already had a login, so their old password stays the same.' : ''}`)
      setV({ name: '', email: '', password: '', role: 'dentist' })
      reload()
      reloadClinic()
    } catch (err) { setProblem(errorText(err)) }
    setBusy(false)
  }
  const toggle = async (s) => {
    try { await setStaffActive(s.user_id, !s.is_active); toast(s.is_active ? `${s.full_name} can no longer open the admin.` : `${s.full_name} has access again.`) } catch (e) { toast(errorText(e)) }
    reload()
    reloadClinic()
  }
  return (
    <Section title="Staff" text="Receptionists handle bookings and patients. Only dentists can change hours, prices and staff.">
      {!data ? <Loading className="h-16" /> : (
        <ul className="divide-y divide-line dark:divide-[#26386A]">
          {data.map((s) => (
            <li key={s.user_id} className="flex min-h-[60px] items-center justify-between gap-3">
              <span><span className="text-[15px] font-semibold">{s.full_name}</span><span className={`block text-[13px] capitalize ${muted}`}>{s.role}{!s.is_active && ', no access'}</span></span>
              {s.user_id !== me.user_id && s.role !== 'owner' && <Button look="quiet" onClick={() => toggle(s)}>{s.is_active ? 'Remove access' : 'Give access'}</Button>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="mt-4 grid gap-3 border-t border-line pt-5 dark:border-[#26386A] sm:grid-cols-2">
        <h3 className="text-[17px] sm:col-span-2">Add a dentist or receptionist</h3>
        <Field label="Role">{(id) => <select id={id} className="field" value={v.role} onChange={set('role')}><option value="dentist">Dentist</option><option value="receptionist">Receptionist</option></select>}</Field>
        <Field label="Name" placeholder={v.role === 'dentist' ? 'Dr. Ana Reyes' : 'Joy Cruz'} maxLength={80} value={v.name} onChange={set('name')} />
        <Field label="Email" type="email" autoComplete="off" value={v.email} onChange={set('email')} />
        <Field label="First password" hint="8 or more characters" type="text" autoComplete="off" maxLength={72} value={v.password} onChange={set('password')} />
        <p className={`text-[14px] sm:col-span-2 ${muted}`}>Give them this email and password. They can change the password in their own Settings.</p>
        <Button type="submit" busy={busy} className="sm:col-span-2 sm:justify-self-start">Add {v.role}</Button>
        {problem && <div className="sm:col-span-2"><Problem>{problem}</Problem></div>}
      </form>
    </Section>
  )
}

function Pin() {
  const { toast } = useAdmin()
  const { data: has, reload } = useLive(hasPin, 'pin')
  return (
    <Section title="Medical records PIN" text={has ? 'Only you know this PIN. It opens the dental chart, medical history and visit notes.' : 'Create a PIN to open the dental chart, medical history and visit notes.'}>
      {has === undefined ? <Loading className="h-24" /> : <div className="max-w-sm"><PinForm key={String(has)} change={has} onDone={() => { toast('PIN saved.'); reload() }} /></div>}
    </Section>
  )
}

function Password() {
  const { toast } = useAdmin()
  const [v, setV] = useState({ a: '', b: '' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function save(e) {
    e.preventDefault()
    if (v.a.length < 8) return setProblem('The password needs at least 8 characters.')
    if (v.a !== v.b) return setProblem('The two passwords don’t match.')
    setBusy(true)
    try { await setPassword(v.a); toast('Password changed.'); setV({ a: '', b: '' }) } catch (err) { setProblem(errorText(err)) }
    setBusy(false)
  }
  const field = (k, label) => <Field label={label} type="password" autoComplete="new-password" maxLength={72} value={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setProblem('') }} />
  return (
    <Section title="Your password" text="Change the password you sign in with.">
      <form onSubmit={save} noValidate className="max-w-sm space-y-4">{field('a', 'New password')}{field('b', 'Repeat password')}<Problem>{problem}</Problem><Button type="submit" busy={busy}>Change password</Button></form>
    </Section>
  )
}

export default function Settings() {
  const { isDentist } = useAdmin()
  return (
    <div className="max-w-3xl">
      <PageTitle>Settings</PageTitle>
      <div className="space-y-5">
        <DaysOff />
        {isDentist ? <><Hours /><Services /><Team /><Pin /></> : <p className={`text-[14px] ${muted}`}>Only the dentist can change opening hours, prices and staff.</p>}
        <Password />
      </div>
    </div>
  )
}
