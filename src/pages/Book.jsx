import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import DatePicker from '../components/DatePicker'
import ServicePicker from '../components/ServicePicker'
import Select from '../components/Select'
import { ArrowRight, Calendar, Check, Lock } from '../components/Icons'
import { bookableServices } from '../data/services'
import { bookingConfig, clinic } from '../data/clinic'
import { createBooking, getBlockedDates, getTakenTimes } from '../lib/bookingStore'
import { notifyClinicNewBooking, notifyPatient } from '../lib/notify'
import { bookableDates, formatDate, formatTime, slotsForDay } from '../lib/slots'

const PH_MOBILE = /^(\+63|0)9\d{9}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const RELATIONSHIPS = ['Parent', 'Guardian', 'Spouse or partner', 'Son or daughter', 'Sibling', 'Other relative', 'Caregiver']

export default function Book() {
  const [params] = useSearchParams()
  const preset = bookableServices.some((s) => s.slug === params.get('service')) ? params.get('service') : ''

  const [form, setForm] = useState({ services: preset ? [preset] : [], date: '', time: '', bookingFor: 'self', patientType: '', hmo: '', patientName: '', relationship: '', name: '', phone: '', email: '', notes: '', consent: false })
  const [errors, setErrors] = useState({})
  const [dates, setDates] = useState([])
  const [taken, setTaken] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(null)
  const [submitError, setSubmitError] = useState('')
  // Set synchronously so a fast double click can't send twice before React re-renders.
  const sendingRef = useRef(false)
  // Honeypot: hidden from people, but bots fill every field.
  const honeypotRef = useRef(null)

  useEffect(() => {
    getBlockedDates()
      .then((blocked) => setDates(bookableDates(blocked)))
      .catch((err) => {
        // Still show the open days; the database refuses bookings on blocked days anyway.
        setDates(bookableDates([]))
        setSubmitError(err.message)
      })
  }, [])

  useEffect(() => {
    if (form.date) getTakenTimes(form.date).then(setTaken).catch((err) => setSubmitError(err.message))
  }, [form.date])

  const times = useMemo(
    () => slotsForDay(form.date).filter((t) => (taken[t] || 0) < bookingConfig.patientsPerSlot),
    [taken, form.date]
  )

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value, ...(key === 'date' ? { time: '' } : {}) }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    setSubmitError('')
  }

  const forOther = form.bookingFor === 'other'
  const servicesPicked = form.services.length > 0
  const serviceNames = form.services.map((slug) => bookableServices.find((s) => s.slug === slug)?.name).filter(Boolean)

  const validate = () => {
    const e = {}
    if (form.services.length === 0) e.services = 'Choose at least one service.'
    if (!form.date) e.date = 'Choose a date.'
    if (!form.time) e.time = 'Choose a time.'
    if (!form.patientType) e.patientType = 'Tell us if this is the patient’s first visit.'
    if (forOther && !form.patientName.trim()) e.patientName = 'Enter the patient’s full name.'
    if (forOther && !form.relationship) e.relationship = 'Choose your relationship to the patient.'
    if (!form.name.trim()) e.name = 'Enter your full name.'
    if (!PH_MOBILE.test(form.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a mobile number like 0917 123 4567.'
    if (!EMAIL.test(form.email.trim())) e.email = 'Enter a valid email address.'
    if (!form.consent) e.consent = 'Please agree so we can use these details to book the visit.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev) => {
    ev.preventDefault()
    if (sendingRef.current) return
    if (!validate()) return
    // A filled honeypot means a bot: show success, but save nothing and send no emails.
    if (honeypotRef.current?.value) {
      setDone({ ...form, serviceName: serviceNames.join(', '), serviceCount: serviceNames.length })
      return
    }
    sendingRef.current = true
    setSubmitting(true)
    try {
      // Several services are saved as one readable list, e.g. "Tooth Whitening, Veneers".
      await createBooking({
        ...form,
        patientName: forOther ? form.patientName : '',
        relationship: forOther ? form.relationship : '',
        phone: form.phone.replace(/[\s-]/g, ''),
        service: serviceNames.join(', '),
        capacity: bookingConfig.patientsPerSlot,
      })
      // Emails go out in the background; they never hold up or undo the booking.
      const sent = {
        name: form.name.trim(),
        phone: form.phone.replace(/[\s-]/g, ''),
        email: form.email.trim(),
        service: serviceNames.join(', '),
        date: form.date,
        time: form.time,
        // The clinic's email shows the visit type and HMO at the top of the notes.
        notes: [`${form.patientType === 'existing' ? 'Returning patient' : 'First visit'} · ${form.hmo.trim() ? `HMO: ${form.hmo.trim()}` : 'No HMO'}`, form.notes.trim()].filter(Boolean).join('\n'),
        patientName: forOther ? form.patientName.trim() : '',
      }
      Promise.all([notifyClinicNewBooking(sent), notifyPatient(sent, 'received')])
      setDone({ ...form, serviceName: serviceNames.join(', '), serviceCount: serviceNames.length })
    } catch (err) {
      setSubmitError(err.message)
      getTakenTimes(form.date).then(setTaken).catch(() => {})
    } finally {
      sendingRef.current = false
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <section className="bg-cream dark:bg-[#0A1430]">
        <div className="container-x max-w-2xl py-20 text-center md:py-28">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ice dark:bg-[#14295A] text-brand dark:text-sparkle">
            <Check className="h-8 w-8" />
          </span>
          <h1 className="mt-6 text-[40px] leading-tight md:text-[52px]">Booking request sent</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted dark:text-[#B4BCD0]">
            Thank you, {done.name.split(' ')[0]}. We’ll contact you at {done.phone} to confirm{' '}
            {done.bookingFor === 'other' ? `${done.patientName.split(' ')[0]}’s` : 'your'} appointment.
          </p>
          <dl className="mx-auto mt-8 max-w-sm space-y-3 rounded-3xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-6 text-left text-[15px]">
            {done.bookingFor === 'other' && (
              <div className="flex justify-between gap-4"><dt className="text-muted dark:text-[#B4BCD0]">Patient</dt><dd className="text-right font-semibold text-navy dark:text-[#F4EFE6]">{done.patientName}</dd></div>
            )}
            <div className="flex justify-between gap-4"><dt className="text-muted dark:text-[#B4BCD0]">{done.serviceCount > 1 ? 'Services' : 'Service'}</dt><dd className="text-right font-semibold text-navy dark:text-[#F4EFE6]">{done.serviceName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted dark:text-[#B4BCD0]">Date</dt><dd className="font-semibold text-navy dark:text-[#F4EFE6]">{formatDate(done.date, { weekday: 'long', month: 'long', day: 'numeric' })}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted dark:text-[#B4BCD0]">Time</dt><dd className="font-semibold text-navy dark:text-[#F4EFE6]">{formatTime(done.time)}</dd></div>
          </dl>
          <p className="mt-6 text-[14px] text-muted dark:text-[#B4BCD0]">
            Need to change it? Call <a href={clinic.phoneHref} className="font-semibold text-navy dark:text-[#F4EFE6]">{clinic.phone}</a>.
          </p>
          <RedirectHome />
        </div>
      </section>
    )
  }

  const err = (k) => errors[k] && <p className="mt-1.5 text-[13px] font-medium text-red-700">{errors[k]}</p>

  return (
    <>
      <PageHeader eyebrow="Book online" title="Book an appointment." italic="appointment." crumbs={[{ label: 'Book' }]}>
        Pick your services, date and time. It’s free to book and no payment is needed online.
      </PageHeader>

      <section className="bg-white dark:bg-[#111F42] py-14 md:py-20">
        <form onSubmit={submit} noValidate className="container-x grid max-w-4xl gap-10">
          {/* Honeypot for spam bots. Visually hidden and skipped by keyboard and screen readers. */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input ref={honeypotRef} id="website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          {/* 1. Service */}
          <fieldset className="min-w-0">
            <legend className="font-display text-[24px] font-extrabold text-navy dark:text-[#F4EFE6]">1. Choose your services</legend>
            <div className="mt-4">
              <ServicePicker value={form.services} onChange={(v) => set('services', v)} />
            </div>
            {err('services')}
          </fieldset>

          {/* 2 + 3. Date and time, side by side on larger screens. Locked until a service is picked. */}
          <Locked locked={!servicesPicked} message="Choose your services first to pick a date">
            <div className="grid gap-10 md:grid-cols-[minmax(0,400px)_1fr] md:gap-12">
              <fieldset>
                <legend className="font-display text-[24px] font-extrabold text-navy dark:text-[#F4EFE6]">2. Pick a date</legend>
                <div className="mt-4">
                  {dates.length > 0 ? (
                    <DatePicker available={dates} value={form.date} onChange={(d) => set('date', d)} />
                  ) : (
                    <div className="h-[380px] rounded-[28px] border border-line dark:border-[#26386A] bg-cream dark:bg-[#0A1430]" aria-hidden="true" />
                  )}
                </div>
                {err('date')}
              </fieldset>

              <fieldset className="min-w-0">
                <legend className="font-display text-[24px] font-extrabold text-navy dark:text-[#F4EFE6]">3. Pick a time</legend>
                {!form.date ? (
                  <p className="mt-4 flex items-center gap-2 text-[15px] text-muted dark:text-[#B4BCD0]"><Calendar /> Choose a date first.</p>
                ) : (
                  <div key={form.date} className="animate-rise">
                    <p className="mt-4 text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">
                      {formatDate(form.date, { weekday: 'long', month: 'long', day: 'numeric' })}
                    </p>
                    {times.length === 0 ? (
                      <p className="mt-3 text-[15px] text-muted dark:text-[#B4BCD0]">This day is fully booked. Please pick another date.</p>
                    ) : (
                      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Time">
                        {times.map((t) => {
                          const on = form.time === t
                          return (
                            <button
                              type="button"
                              key={t}
                              role="radio"
                              aria-checked={on}
                              onClick={() => set('time', t)}
                              className={`rounded-full border py-3 text-[15px] font-semibold transition duration-300 ease-lux ${
                                on ? 'border-navy dark:border-brand bg-navy dark:bg-brand text-white shadow-[0_8px_20px_rgba(16,43,102,0.2)] dark:shadow-black/30' : 'border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] text-navy dark:text-[#F4EFE6] hover:border-brand'
                              }`}
                            >
                              {formatTime(t)}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
                {err('time')}
              </fieldset>
            </div>
          </Locked>

          {/* 4. Details. Locked until a date and time are picked. */}
          <Locked locked={!(servicesPicked && form.date && form.time)} message="Pick a date and time first to add your details">
            <fieldset>
              <legend className="font-display text-[24px] font-extrabold text-navy dark:text-[#F4EFE6]">4. Your details</legend>

              <div className="mt-4 overflow-hidden rounded-[28px] border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42]">
                {/* Appointment summary */}
                <div className="grid gap-5 bg-cream dark:bg-[#0A1430] px-6 py-6 sm:grid-cols-[1fr_auto_auto] sm:items-end sm:gap-10 md:px-10">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted dark:text-[#B4BCD0]">Your appointment</p>
                    <p className="mt-2 font-serif text-[20px] leading-snug text-navy dark:text-[#F4EFE6]">{serviceNames.join(' · ') || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted dark:text-[#B4BCD0]">Date</p>
                    <p className="mt-2 text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">{form.date ? formatDate(form.date, { weekday: 'short', month: 'long', day: 'numeric' }) : '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted dark:text-[#B4BCD0]">Time</p>
                    <p className="mt-2 text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">{form.time ? formatTime(form.time) : '—'}</p>
                  </div>
                </div>

                <div className="px-6 py-8 md:px-10 md:py-10">
                  {/* Who is it for: segmented switch */}
                  <p id="for-label" className="label-line">Who is this appointment for?</p>
                  <div className="mt-3 inline-grid grid-cols-2 rounded-full border border-line dark:border-[#26386A] bg-cream dark:bg-[#0A1430] p-1" role="radiogroup" aria-labelledby="for-label">
                    {[['self', 'Myself'], ['other', 'Someone else']].map(([value, text]) => {
                      const on = form.bookingFor === value
                      return (
                        <button
                          type="button"
                          key={value}
                          role="radio"
                          aria-checked={on}
                          onClick={() => set('bookingFor', value)}
                          className={`rounded-full px-6 py-2.5 text-[14.5px] font-semibold transition duration-300 ease-lux ${
                            on ? 'bg-navy dark:bg-brand text-white shadow-[0_6px_16px_rgba(16,43,102,0.2)] dark:shadow-black/30' : 'text-muted dark:text-[#B4BCD0] hover:text-navy dark:hover:text-[#F4EFE6]'
                          }`}
                        >
                          {text}
                        </button>
                      )
                    })}
                  </div>

                  {/* New or returning patient, and HMO (both saved with the booking) */}
                  <div className="mt-8 grid gap-x-8 gap-y-7 md:grid-cols-2">
                    <div>
                      <p id="type-label" className="label-line">Has the patient visited us before?</p>
                      <div className="mt-3 inline-grid grid-cols-2 rounded-full border border-line dark:border-[#26386A] bg-cream dark:bg-[#0A1430] p-1" role="radiogroup" aria-labelledby="type-label">
                        {[['new', 'First visit'], ['existing', 'Returning']].map(([value, text]) => {
                          const on = form.patientType === value
                          return (
                            <button
                              type="button"
                              key={value}
                              role="radio"
                              aria-checked={on}
                              onClick={() => set('patientType', value)}
                              className={`rounded-full px-6 py-2.5 text-[14.5px] font-semibold transition duration-300 ease-lux ${
                                on ? 'bg-navy dark:bg-brand text-white shadow-[0_6px_16px_rgba(16,43,102,0.2)] dark:shadow-black/30' : 'text-muted dark:text-[#B4BCD0] hover:text-navy dark:hover:text-[#F4EFE6]'
                              }`}
                            >
                              {text}
                            </button>
                          )
                        })}
                      </div>
                      {err('patientType')}
                    </div>
                    <div>
                      <label htmlFor="hmo" className="label-line">HMO <span className="normal-case tracking-normal text-muted/80 dark:text-[#B4BCD0]/80">(optional)</span></label>
                      <input id="hmo" className="field-line" maxLength={80} placeholder="Leave blank if none, e.g. Maxicare" value={form.hmo} onChange={(e) => set('hmo', e.target.value)} />
                    </div>
                  </div>

                  {forOther && (
                    <div className="mt-8 animate-drop rounded-3xl bg-ice dark:bg-[#14295A] px-6 py-6 md:px-8">
                      <p className="text-[14px] leading-relaxed text-navy dark:text-[#F4EFE6]">
                        For example, a parent booking for a child or a relative booking for a senior. We’ll contact you, not the patient, to confirm.
                      </p>
                      <div className="mt-6 grid gap-x-8 gap-y-7 md:grid-cols-2">
                        <div>
                          <label htmlFor="patientName" className="label-line">Patient’s full name</label>
                          <input id="patientName" className="field-line" value={form.patientName} onChange={(e) => set('patientName', e.target.value)} />
                          {err('patientName')}
                        </div>
                        <div>
                          <label htmlFor="relationship" className="label-line">Your relationship to the patient</label>
                          <Select
                            id="relationship"
                            value={form.relationship}
                            onChange={(v) => set('relationship', v)}
                            options={RELATIONSHIPS}
                            placeholder="Choose one"
                          />
                          {err('relationship')}
                        </div>
                      </div>
                    </div>
                  )}

                  {forOther && <p className="mt-10 font-display text-[19px] font-extrabold text-navy dark:text-[#F4EFE6]">Your contact details</p>}
                  <div className={`grid gap-x-8 gap-y-7 md:grid-cols-2 ${forOther ? 'mt-5' : 'mt-9'}`}>
                    <div className="md:col-span-2">
                      <label htmlFor="name" className="label-line">{forOther ? 'Your full name' : 'Full name'}</label>
                      <input id="name" className="field-line" autoComplete="name" placeholder="Juan Dela Cruz" value={form.name} onChange={(e) => set('name', e.target.value)} />
                      {err('name')}
                    </div>
                    <div>
                      <label htmlFor="phone" className="label-line">{forOther ? 'Your mobile number' : 'Mobile number'}</label>
                      <input id="phone" className="field-line" inputMode="tel" autoComplete="tel" placeholder="0917 123 4567" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                      {err('phone')}
                    </div>
                    <div>
                      <label htmlFor="email" className="label-line">{forOther ? 'Your email' : 'Email'}</label>
                      <input id="email" type="email" className="field-line" autoComplete="email" placeholder="name@email.com" value={form.email} onChange={(e) => set('email', e.target.value)} />
                      {err('email')}
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="notes" className="label-line">Notes <span className="normal-case tracking-normal text-muted/80 dark:text-[#B4BCD0]/80">(optional)</span></label>
                      <textarea id="notes" rows={2} className="field-line resize-none" placeholder={forOther ? 'Anything we should know before the visit' : 'Anything we should know before your visit'} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
                      <p className="mt-2 text-[12.5px] text-muted dark:text-[#B4BCD0]">Please don’t include detailed medical history here. We’ll ask privately at the clinic.</p>
                    </div>
                  </div>

                  <label className="mt-9 flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink dark:text-[#F4EFE6]">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-navy" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} />
                    <span>
                      {forOther
                        ? `I am authorised to share the patient’s details, and I agree that ${clinic.shortName} may use both our details to schedule and confirm this appointment, as described in the `
                        : `I agree that ${clinic.shortName} may use my details to schedule and confirm my appointment, as described in the `}
                      <Link to="/privacy" className="font-semibold text-brand dark:text-sparkle underline underline-offset-2">privacy policy</Link>.
                    </span>
                  </label>
                  {err('consent')}
                </div>

                {/* Confirm */}
                <div className="flex flex-col-reverse gap-5 border-t border-line dark:border-[#26386A] px-6 py-6 sm:flex-row sm:items-center sm:justify-between md:px-10">
                  <p className="text-[13px] text-muted dark:text-[#B4BCD0]">Free to book · No payment online · We’ll call to confirm</p>
                  <button type="submit" disabled={submitting} className="btn-primary w-full px-8 sm:w-auto">
                    {submitting ? 'Sending…' : <>Confirm booking <ArrowRight className="h-4 w-4" /></>}
                  </button>
                </div>
                {submitError && <p className="mx-6 mb-6 rounded-xl bg-red-50 p-3 text-[14px] font-medium text-red-700 md:mx-10">{submitError}</p>}
              </div>
            </fieldset>
          </Locked>
        </form>
      </section>
    </>
  )
}

// Faded, blurred and not clickable until the earlier step is done, with a small note on top.
// inert keeps keyboard and screen-reader users out of it too.
function Locked({ locked, message, children }) {
  return (
    <div className="relative">
      <div
        className={`transition duration-700 ease-lux ${locked ? 'pointer-events-none select-none opacity-35 blur-[1.5px]' : ''}`}
        inert={locked ? '' : undefined}
        aria-hidden={locked || undefined}
      >
        {children}
      </div>
      {locked && (
        <div className="absolute inset-0 flex items-start justify-center pt-24 md:pt-32">
          <p className="mx-4 flex animate-drop items-center gap-3 rounded-full border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] py-2.5 pl-2.5 pr-5 text-[14px] font-semibold text-navy dark:text-[#F4EFE6] shadow-[0_14px_32px_rgba(16,43,102,0.12)] dark:shadow-black/30">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ice dark:bg-[#14295A] text-brand dark:text-sparkle">
              <Lock className="h-4 w-4" />
            </span>
            {message}
          </p>
        </div>
      )}
    </div>
  )
}

// After booking: a quiet countdown back to the home page. Patients can stop it
// (needed for screen-reader users and anyone still reading the summary).
const REDIRECT_SECONDS = 12

function RedirectHome() {
  const navigate = useNavigate()
  const [left, setLeft] = useState(REDIRECT_SECONDS)
  const [paused, setPaused] = useState(false)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const id = requestAnimationFrame(() => setStarted(true))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (paused) return
    if (left <= 0) {
      navigate('/')
      return
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left, paused, navigate])

  return (
    <div className="mx-auto mt-10 max-w-sm">
      <Link to="/" className="btn-primary w-full justify-center">Back to home</Link>
      {paused ? (
        <p className="mt-5 text-[13px] tracking-wide text-muted dark:text-[#B4BCD0]">Take your time. You can return whenever you like.</p>
      ) : (
        <>
          <div className="mt-6 h-px w-full overflow-hidden bg-line dark:bg-[#26386A]" aria-hidden="true">
            <div
              className="h-px bg-brand ease-linear"
              style={{
                width: started ? '100%' : '0%',
                transitionProperty: 'width',
                transitionDuration: `${REDIRECT_SECONDS}s`,
              }}
            />
          </div>
          <p className="mt-4 text-[13px] tracking-wide text-muted dark:text-[#B4BCD0]" aria-live="off">
            Returning you to the home page in {left}s ·{' '}
            <button type="button" onClick={() => setPaused(true)} className="font-semibold text-brand dark:text-sparkle underline-offset-4 hover:underline">
              Stay here
            </button>
          </p>
        </>
      )}
    </div>
  )
}
