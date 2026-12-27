// Staff time in and out with a selfie, on one shared device. Dentists also see the photos, hours and corrections.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Plus } from '../components/Icons'
import { addDays, quickRange } from '../lib/adminTools'
import { formatDate, formatTime } from '../lib/slots'
import { clock, dayOf, deleteShiftPhoto, errorText, fixShift, getClockBoard, getClockDay, getClockHours, saveClockPerson, timeOf, toISO } from './api'
import { Chips } from './dentists'
import { useSave } from './money'
import { Button, Field, Loading, muted, Note, PageTitle, panel, Problem, ring, Sheet, strong, useAdmin, useLive } from './ui'

const at = (iso) => formatTime(timeOf(iso))
const LONG = { weekday: 'long', month: 'long', day: 'numeric' }
const span = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
const jpeg = (b64) => `data:image/jpeg;base64,${b64}`

const CAMERA = {
  NotAllowedError: 'The camera is blocked. Allow the camera for this site in the browser’s settings, then try again.',
  NotFoundError: 'No camera found on this device.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
}

/** Live camera, then the photo to check. onPhoto(base64 jpeg | null) */
function Camera({ photo, onPhoto }) {
  const video = useRef(null)
  const [state, setState] = useState('starting') // starting | on | an error message
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (photo) return undefined
    let stream, stopped = false
    setState('starting')
    if (!navigator.mediaDevices?.getUserMedia) { setState('This browser can’t use the camera here. Open the admin with https, in Safari or Chrome.'); return undefined }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } }, audio: false }).then(async (s) => {
      if (stopped) return s.getTracks().forEach((t) => t.stop())
      stream = s
      video.current.srcObject = s
      await video.current.play()
      setState('on')
    }).catch((e) => { if (!stopped) setState(CAMERA[e.name] ?? 'The camera didn’t start. Please try again.') })
    return () => { stopped = true; stream?.getTracks().forEach((t) => t.stop()) }
  }, [photo, turn])
  function take() {
    const v = video.current
    const side = Math.min(v.videoWidth, v.videoHeight)
    if (!side) return
    const c = Object.assign(document.createElement('canvas'), { width: 480, height: 480 })
    c.getContext('2d').drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, 480, 480)
    onPhoto(c.toDataURL('image/jpeg', 0.75).split(',')[1])
  }
  const broken = !['starting', 'on'].includes(state)
  if (photo) {
    return (
      <div className="space-y-3">
        <img src={jpeg(photo)} alt="Your selfie" className="aspect-square w-full rounded-2xl object-cover [transform:scaleX(-1)]" />
        <Button look="secondary" className="w-full" onClick={() => onPhoto(null)}>Take it again</Button>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      {broken ? <><Problem>{state}</Problem><Button look="secondary" className="w-full" onClick={() => setTurn(turn + 1)}>Try again</Button></> : (
        <>
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-ink">
            <video ref={video} muted playsInline className="h-full w-full object-cover [transform:scaleX(-1)]" />
            {state === 'starting' && <p role="status" className="absolute inset-0 grid place-items-center text-[15px] font-semibold text-white">Starting the camera…</p>}
          </div>
          <Button className="min-h-[56px] w-full !text-[16px]" disabled={state !== 'on'} onClick={take}>Take selfie</Button>
        </>
      )}
    </div>
  )
}

function ClockSheet({ person, onClose, onDone }) {
  const kind = person.since ? 'out' : 'in'
  const [photo, setPhoto] = useState(null)
  const [saved, setSaved] = useState(null)
  const s = useSave()
  const finish = useRef(onDone)
  finish.current = onDone
  useEffect(() => {
    if (!saved) return undefined
    const t = setTimeout(() => finish.current(), 6000) // ready for the next person
    return () => clearTimeout(t)
  }, [saved])
  if (saved) {
    return (
      <Sheet title={kind === 'in' ? 'You’re timed in' : 'You’re timed out'} onClose={onDone}>
        <div className="space-y-5 text-center">
          <img src={jpeg(photo)} alt="" className="mx-auto aspect-square w-44 rounded-full object-cover [transform:scaleX(-1)]" />
          <div role="status"><p className={`text-[18px] font-bold ${strong}`}>{person.name}</p><p className={`mt-1 font-display text-[40px] font-extrabold leading-tight tabular-nums ${strong}`}>{at(saved)}</p><p className={`text-[15px] ${muted}`}>{kind === 'in' ? 'Have a good shift.' : 'Thank you for today.'}</p></div>
          <Button className="w-full" onClick={onDone}>Done</Button>
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet title={kind === 'in' ? 'Time in' : 'Time out'} onClose={onClose}>
      <div className="space-y-4">
        <p className={`text-[18px] font-bold ${strong}`}>{person.name}{kind === 'out' && <span className={`block text-[14px] font-normal ${muted}`}>In since {at(person.since)}</span>}</p>
        <Camera photo={photo} onPhoto={(p) => { setPhoto(p); s.setProblem('') }} />
        {photo && <Button className="min-h-[56px] w-full !text-[16px]" busy={s.busy} onClick={() => s.save(() => '', async (key) => setSaved(await clock(key, person.id, kind, photo)))}>{kind === 'in' ? 'Time in now' : 'Time out now'}</Button>}
        <Problem>{s.problem}</Problem>
        <p className={`text-[13px] leading-relaxed ${muted}`}>Your photo is proof of your time in and out. Only the dentists can see it, and it’s deleted after 60 days.</p>
      </div>
    </Sheet>
  )
}

/** Correct a shift, add a missed one, or void one. shift null = add */
function FixSheet({ shift, day, people, onClose, onDone }) {
  const { toast } = useAdmin()
  const [v, setV] = useState({ person: '', in: shift ? timeOf(shift.time_in) : '', out: shift?.time_out ? timeOf(shift.time_out) : '', reason: '' })
  const s = useSave()
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); s.setProblem('') }
  const save = (isVoid) => s.save(
    () => (!shift && !v.person ? 'Choose who it’s for.' : !isVoid && !v.in ? 'Enter the time in.' : !v.reason.trim() ? 'Write why, so everyone knows later.' : ''),
    async () => {
      const outDay = v.out && v.out <= v.in ? addDays(day, 1) : day // finished after midnight
      await fixShift(shift?.id ?? null, v.person || null, isVoid ? null : toISO(day, v.in), isVoid || !v.out ? null : toISO(outDay, v.out), v.reason, isVoid)
      toast(isVoid ? 'Voided.' : 'Time saved.')
      onDone()
    }
  )
  return (
    <Sheet title={shift ? 'Correct time' : 'Add a missed shift'} onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(false) }}>
        <p className="text-[15px]">{shift && <strong className={strong}>{shift.name}, </strong>}{formatDate(day, LONG)}</p>
        {!shift && <Field label="Who?">{(id) => <select id={id} className="field" value={v.person} onChange={set('person')}><option value="">Choose a person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>}
        <div className="grid grid-cols-2 gap-3"><Field label="Time in" type="time" value={v.in} onChange={set('in')} /><Field label="Time out" type="time" value={v.out} onChange={set('out')} /></div>
        <Field label="Why?" maxLength={200} placeholder="e.g. Forgot to time out" value={v.reason} onChange={set('reason')} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Save time</Button>
        {shift && <Button look="quiet" className="w-full !text-red-700 dark:!text-red-300" disabled={s.busy} onClick={() => save(true)}>Void this shift</Button>}
      </form>
    </Sheet>
  )
}

/** One photo, larger. The dentist can delete it here; the hours stay. */
function PhotoSheet({ b64, label, time, remove, onClose, onDone }) {
  const { toast } = useAdmin()
  const [sure, setSure] = useState(false)
  const s = useSave()
  return (
    <Sheet title={label} onClose={() => !s.busy && onClose()}>
      <img src={jpeg(b64)} alt={label} className="w-full rounded-2xl" />
      <p className={`mt-3 text-[15px] ${muted}`}>{formatDate(dayOf(time), LONG)}, {at(time)}</p>
      {!sure ? <Button look="quiet" className="mt-4 w-full !text-red-700 dark:!text-red-300" onClick={() => setSure(true)}>Delete photo</Button> : (
        <div className="mt-5 space-y-4">
          <p className="text-[15px]"><strong className={strong}>Delete this photo?</strong> The time and hours stay, but there’s no longer a photo as proof. This can’t be undone.</p>
          <Problem>{s.problem}</Problem>
          <div className="grid grid-cols-2 gap-3">
            <Button look="secondary" disabled={s.busy} onClick={() => { setSure(false); s.setProblem('') }}>Keep photo</Button>
            <Button look="danger" busy={s.busy} onClick={() => s.save(() => '', async () => { await remove(); toast('Photo deleted. The hours stay.'); onDone() })}>Delete photo</Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function Photo({ b64, label, time, remove, onDone }) {
  const [big, setBig] = useState(false)
  return (
    <figure className="w-[92px] shrink-0 text-center">
      {b64 ? <button type="button" onClick={() => setBig(true)} aria-label={`${label}, see the photo larger`} className={`block rounded-xl ${ring}`}><img src={jpeg(b64)} alt={label} loading="lazy" className="aspect-square w-[92px] rounded-xl object-cover" /></button>
        : <div className={`grid aspect-square place-items-center rounded-xl bg-cream px-1 text-[12px] dark:bg-[#0A1430] ${muted}`}>{time ? 'No photo' : 'Not yet'}</div>}
      <figcaption className="mt-1.5 text-[14px] font-bold tabular-nums">{time ? at(time) : '–'}</figcaption>
      {big && b64 && <PhotoSheet b64={b64} label={label} time={time} remove={remove} onClose={() => setBig(false)} onDone={() => { setBig(false); onDone() }} />}
    </figure>
  )
}

function DayLog({ people }) {
  const today = dayOf()
  const [day, setDay] = useState(today)
  const [fix, setFix] = useState(null) // { shift } or { shift: null }
  const { data, error, reload } = useLive(() => getClockDay(day), `clock ${day}`, day === today ? 30_000 : 0)
  return (
    <section aria-labelledby="log">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 id="log" className="mr-auto text-[20px]">{day === today ? 'Today’s proof' : formatDate(day, LONG)}</h2>
        <Button look="secondary" className="w-11 !px-0" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="h-5 w-5" /></Button>
        <Button look="secondary" className="w-11 !px-0" aria-label="Next day" disabled={day === today} onClick={() => setDay(addDays(day, 1))}><ChevronRight className="h-5 w-5" /></Button>
        <input type="date" aria-label="Go to date" max={today} className="field !w-[160px] !px-3 !py-2" value={day} onChange={(e) => e.target.value && e.target.value <= today && setDay(e.target.value)} />
        <Button look="secondary" onClick={() => setFix({ shift: null })}>Add missed shift</Button>
      </div>
      {error && <div className="mb-3"><Problem>{errorText(error)}</Problem></div>}
      {!data ? !error && <Loading /> : !data.length ? <p className={`${panel} px-5 py-8 text-center text-[15px] ${muted}`}>Nobody timed in on this day.</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.map((s) => {
            const late = !s.time_out && !s.is_void && Date.now() - new Date(s.time_in) > 16 * 3600_000
            return (
              <li key={s.id} className={`${panel} flex gap-4 p-4 ${s.is_void ? 'opacity-60' : ''}`}>
                <div className="flex shrink-0 gap-2"><Photo b64={s.photo_in} label={`${s.name}, time in`} time={s.time_in} remove={() => deleteShiftPhoto(s.id, 'in')} onDone={reload} /><Photo b64={s.photo_out} label={`${s.name}, time out`} time={s.time_out} remove={() => deleteShiftPhoto(s.id, 'out')} onDone={reload} /></div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className={`break-words text-[16px] font-bold leading-snug ${strong} ${s.is_void ? 'line-through' : ''}`}>{s.name}</p>
                  <p className={`text-[14px] ${late ? 'font-semibold text-red-700 dark:text-red-300' : muted}`}>{s.is_void ? 'Voided' : s.time_out ? span(Math.floor((new Date(s.time_out) - new Date(s.time_in)) / 60000)) : late ? 'No time out' : 'Working now'}</p>
                  {s.edited_by && <p className={`mt-1 break-words text-[13px] ${muted}`}>Changed by {s.edited_by}: {s.edit_reason}</p>}
                  {!s.is_void && <button type="button" aria-label={`Correct ${s.name}'s time`} onClick={() => setFix({ shift: s })} className={`mt-auto min-h-[44px] self-start rounded text-[14px] font-semibold text-brand hover:underline dark:text-sparkle ${ring}`}>Correct</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {fix && <FixSheet shift={fix.shift} day={day} people={people} onClose={() => setFix(null)} onDone={() => { setFix(null); reload() }} />}
    </section>
  )
}

const HOURS = [['week', 'This week'], ['month', 'This month'], ['last', 'Last month']]
function Hours() {
  const today = dayOf()
  const [kind, setKind] = useState('week')
  const range = kind === 'last' ? quickRange('month', addDays(quickRange('month', today).from, -1)) : quickRange(kind, today)
  const { data, error } = useLive(() => getClockHours(range.from, range.to), `hours ${range.from} ${range.to}`)
  function download() {
    const cell = (x) => `"${String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`
    const csv = [['Name', 'Days', 'Hours', 'No time out', 'From', 'To'], ...data.map((r) => [r.name, r.days, (r.minutes / 60).toFixed(2), r.missing, range.from, range.to])].map((r) => r.map(cell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    Object.assign(document.createElement('a'), { href: url, download: `staff-hours-${range.from}-to-${range.to}.csv` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section aria-labelledby="hours">
      <div className="mb-3 flex flex-wrap items-center gap-3"><h2 id="hours" className="mr-auto text-[20px]">Total hours</h2><Chips label="Dates" options={HOURS} value={kind} onChange={setKind} /><Button look="secondary" disabled={!data?.length} onClick={download}><Download /> CSV</Button></div>
      {error && <Problem>{errorText(error)}</Problem>}
      {!data ? !error && <Loading className="h-28" /> : !data.length ? <p className={`${panel} px-5 py-6 text-[14px] ${muted}`}>No hours yet for these dates.</p> : (
        <ul className={`${panel} divide-y divide-line dark:divide-[#26386A]`}>
          {data.map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0"><p className={`break-words text-[15px] font-bold ${strong}`}>{r.name}</p><p className={`text-[13px] ${muted}`}>{r.days} day{r.days === 1 ? '' : 's'}</p>{r.missing > 0 && <p className="text-[13px] font-semibold text-red-700 dark:text-red-300">{r.missing} without a time out, not counted</p>}</div>
              <p className={`shrink-0 font-display text-[18px] font-extrabold tabular-nums ${strong}`}>{span(r.minutes)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function PersonSheet({ people, onClose, onDone }) {
  const { toast } = useAdmin()
  const [name, setName] = useState('')
  const s = useSave()
  const extra = people.filter((p) => !p.has_login)
  return (
    <Sheet title="People on the time clock" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); s.save(() => (name.trim().length < 2 ? 'Enter their name.' : ''), async () => { await saveClockPerson(null, name, true); toast(`${name.trim()} can now time in.`); onDone() }) }}>
        <p className={`text-[14px] leading-relaxed ${muted}`}>Dentists and receptionists are here by themselves. Add anyone else who needs to time in, like an assistant. They don’t need a login.</p>
        <Field label="Name" maxLength={80} value={name} onChange={(e) => { setName(e.target.value); s.setProblem('') }} />
        <Problem>{s.problem}</Problem>
        <Button type="submit" className="w-full" busy={s.busy}>Add person</Button>
        {extra.length > 0 && <ul className="divide-y divide-line border-t border-line dark:divide-[#26386A] dark:border-[#26386A]">{extra.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-1.5 text-[15px]"><span className="font-semibold">{p.name}</span><Button look="quiet" aria-label={`Remove ${p.name}`} onClick={async () => { try { await saveClockPerson(p.id, null, false); toast(`${p.name} was removed. Their past hours stay.`) } catch (e) { toast(errorText(e)) } onDone() }}>Remove</Button></li>)}</ul>}
      </form>
    </Sheet>
  )
}

function Now() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(t) }, [])
  return <p className="flex flex-wrap items-baseline gap-x-3"><span className={`font-display text-[44px] font-extrabold leading-none tabular-nums ${strong}`}>{at(now)}</span><span className={`text-[15px] ${muted}`}>{formatDate(dayOf(now), LONG)}</span></p>
}

export default function TimeClock() {
  const { isDentist } = useAdmin()
  const { data, error, reload } = useLive(getClockBoard, 'board', 30_000)
  const [person, setPerson] = useState(null)
  const [adding, setAdding] = useState(false)
  const [version, setVersion] = useState(0)
  const done = useCallback(() => { setPerson(null); setAdding(false); reload(); setVersion((n) => n + 1) }, [reload])
  return (
    <>
      <PageTitle actions={isDentist && <Button look="secondary" onClick={() => setAdding(true)}><Plus /> People</Button>}>Time clock</PageTitle>
      <div className="space-y-10">
        <section aria-label="Time in and out">
          <div className="mb-5"><Now /></div>
          {error && <div className="mb-4"><Problem>{errorText(error)}</Problem></div>}
          {!data ? !error && <Loading /> : !data.length ? <Note>Nobody is on the time clock yet.</Note> : (
            <>
              <p className={`mb-3 text-[15px] ${muted}`}>Tap your name, then take a selfie.</p>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {data.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPerson(p)} className={`${panel} flex min-h-[88px] w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-cream dark:hover:bg-[#14295A] ${ring}`}>
                      <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${p.since ? 'bg-emerald-500' : 'bg-line dark:bg-[#3A4F88]'}`} />
                      <span className="min-w-0 flex-1"><span className={`block break-words text-[17px] font-bold leading-snug ${strong}`}>{p.name}</span><span className={`block text-[14px] ${muted}`}>{p.since ? `In since ${at(p.since)}` : p.last_out ? `Out at ${at(p.last_out)}` : 'Not in yet'}</span></span>
                      <span className={`shrink-0 rounded-lg px-3 py-2 text-[14px] font-bold ${p.since ? 'bg-ice text-navy dark:bg-[#0A1430] dark:text-[#F4EFE6]' : 'bg-navy text-white dark:bg-brand'}`}>{p.since ? 'Time out' : 'Time in'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        {isDentist && data && <><DayLog key={`d${version}`} people={data} /><Hours key={`h${version}`} /></>}
      </div>
      {person && <ClockSheet person={person} onClose={() => setPerson(null)} onDone={done} />}
      {adding && <PersonSheet people={data ?? []} onClose={() => setAdding(false)} onDone={done} />}
    </>
  )
}
