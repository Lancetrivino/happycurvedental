// Everything the staff side reads from or writes to the database.
// The database checks who is signed in on every call (Row Level Security).

import { addDays } from '../lib/adminTools'
import { CLINIC } from '../lib/clinicInfo'
import { notifyPatient } from '../lib/notify'
import { supabase, unwrap } from '../lib/supabase'

const TZ = 'Asia/Manila'
const CONSENT_VERSION = '2026-12'

/** Clinic day (YYYY-MM-DD) and time (HH:MM) of a timestamp, whatever time zone this device uses. */
export const dayOf = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d))
export const timeOf = (d = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(d))
export const toISO = (day, time = '00:00') => new Date(`${day}T${time}:00+08:00`).toISOString()

const digits = (p) => p.replace(/\D/g, '')
export const isPhMobile = (p) => /^(09\d{9}|639\d{9})$/.test(digits(p))
export const e164 = (p) => `+63${digits(p).slice(-10)}`
export const prettyPhone = (p) => {
  const d = `0${digits(p).slice(-10)}`
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
}

const MESSAGES = {
  bad_phone: 'Enter a Philippine mobile number, like 0917 123 4567.',
  consent_required: 'The patient needs to agree to the privacy policy first.',
  not_pending: 'Someone already changed this booking. Close this to see the latest.',
  name_required: 'Enter a first and last name.',
  no_login: 'There’s no login with that email yet. Create it in Supabase first: Authentication → Users → Add user.',
  already_staff: 'That person is already on the staff list.',
  not_allowed: 'Your account doesn’t have permission to do that.',
  locked: 'Too many wrong tries. Wait 15 minutes, then try again.',
  pin_needed: 'The records locked. Enter your PIN again. What you typed is still here.',
  pin_format: 'The PIN must be 4 to 6 numbers.',
  empty_note: 'Write something in at least one box.',
  future_day: 'Choose today or an earlier date.',
  note_locked: 'This note is more than 24 hours old, so it can’t be changed. Add a new note instead.',
  bad_amount: 'Check the amount.',
  too_much: 'That’s more than what’s left to pay. Someone may have just recorded a payment. Close this to see the latest.',
  pick_method: 'Choose how they paid.',
  bad_discount: 'The discount can’t be more than the price.',
  need_description: 'Say what the fee is for.',
  need_reason: 'Write why, so everyone knows later.',
  has_contract: 'This patient already has a braces contract.',
  contract_closed: 'This braces contract is already closed.',
  bad_next: 'The next adjustment must be after this visit.',
  past_day: 'Choose today or a later date.',
  same_day: 'There’s already a braces visit on that date. Choose another one.',
  below_paid: 'The total can’t be lower than what they’ve already paid.',
  void_dentist: 'This was entered on an earlier day, so only the dentist can void it.',
  has_payments: 'Void its payments first, then the fee.',
  no_function: 'Creating logins isn’t set up yet. The add-staff function has to be deployed in Supabase first.',
  login_failed: 'The login couldn’t be created. Please try again.',
  short_password: 'The password needs at least 8 characters.',
  weak_password: 'That password is too easy to guess. Choose a longer one.',
  same_password: 'That’s already your password. Choose a different one.',
  bad_dentist: 'Choose a dentist from the list.',
  bad_photo: 'The photo didn’t come through. Please take it again.',
  already_in: 'You’re already timed in. Close this to see the latest.',
  not_in: 'You’re not timed in yet. Close this to see the latest.',
  future_time: 'The time can’t be in the future.',
  bad_times: 'Time out must be after time in.',
  person_name: 'Enter their name.',
  person_exists: 'Someone with that name is already on the time clock.',
  has_records: 'This patient has treatment or payment records, so they can’t be deleted.',
  not_found: 'This patient was already deleted.',
  need_title: 'Give the plan a name, like “Fillings and cleaning”.',
  need_items: 'Add at least one treatment.',
  bad_tooth: 'Use a tooth number from the chart, like 16 or 55.',
  item_done: 'This treatment is already done. Close this to see the latest.',
  item_cancelled: 'This treatment was cancelled. Close this to see the latest.',
  undo_too_late: 'Done can only be undone on the same day. Void the fee in Payments instead.',
}
export const errorText = (e) => {
  const m = String(e?.message ?? e)
  if (MESSAGES[m]) return MESSAGES[m]
  return /fetch|network/i.test(m) ? 'No connection. Check your internet and try again.' : 'That didn’t work. Please try again.'
}

// ---------- Appointments ----------

const COLS =
  'id,ref_code,status,source,starts_at,ends_at,booked_name,booked_phone,booked_email,is_first_visit,hmo,contact_name,relationship,patient_note,patient_id,dentist_id,created_at,cancelled_reason,appointment_services(services(name))'

// name/phone/email are the contact person; patientName is set only when they booked for someone else.
// `who` is always the patient.
const toBooking = (r) => ({
  id: r.id,
  ref: r.ref_code,
  status: r.status,
  source: r.source,
  date: dayOf(r.starts_at),
  time: timeOf(r.starts_at),
  startsAt: new Date(r.starts_at),
  endsAt: new Date(r.ends_at),
  minutes: Math.round((new Date(r.ends_at) - new Date(r.starts_at)) / 60000),
  who: r.booked_name,
  name: r.contact_name || r.booked_name,
  patientName: r.contact_name ? r.booked_name : '',
  relationship: r.relationship || '',
  phone: prettyPhone(r.booked_phone),
  email: r.booked_email || '',
  patientType: r.is_first_visit == null ? '' : r.is_first_visit ? 'new' : 'existing',
  hmo: r.hmo || '',
  service: r.appointment_services.map((s) => s.services?.name).filter(Boolean).join(', ') || 'No service chosen',
  notes: r.patient_note || '',
  patientId: r.patient_id,
  dentistId: r.dentist_id,
  createdAt: r.created_at,
  cancelledReason: r.cancelled_reason || '',
})
const appointments = (branch) => supabase.from('appointments').select(COLS).eq('branch_id', branch)

export const getPending = async (branch) =>
  unwrap(await appointments(branch).eq('status', 'pending').order('starts_at')).map(toBooking)

export const getDay = async (branch, day) =>
  unwrap(await appointments(branch).neq('status', 'pending').gte('starts_at', toISO(day)).lt('starts_at', toISO(addDays(day, 1))).order('starts_at')).map(toBooking)

/** All bookings in a date range ('' = open ended), 1,000 at a time because that's the database's limit per request. */
export async function getRange(branch, { from, to }) {
  const rows = []
  for (let start = 0; ; start += 1000) {
    let q = appointments(branch).order('starts_at').order('id').range(start, start + 999)
    if (from) q = q.gte('starts_at', toISO(from))
    if (to) q = q.lt('starts_at', toISO(addDays(to, 1)))
    const page = unwrap(await q)
    rows.push(...page)
    if (page.length < 1000) return rows.map(toBooking)
  }
}

export const getMatches = async (clinicId, name, phone) =>
  unwrap(await supabase.rpc('possible_duplicates', { p_clinic: clinicId, p_name: name, p_phone: phone, p_birthdate: null }))

export const approve = async (id, patient, first, last) =>
  unwrap(await supabase.rpc('approve_booking', { p_appointment: id, p_patient: patient, p_first: first, p_last: last }))

/** dentist null = keep the same one */
export const move = async (id, day, time, minutes, force, dentist = null) =>
  unwrap(await supabase.rpc('staff_move_booking', { p_appointment: id, p_starts_at: toISO(day, time), p_minutes: minutes, p_force: force, p_dentist: dentist }))

/** { [dentist id]: 'free' | 'busy' | 'off' } at that time */
export const getAvailability = async (branch, day, time, minutes, except) =>
  Object.fromEntries(unwrap(await supabase.rpc('dentist_availability', { p_branch: branch, p_start: toISO(day, time), p_minutes: minutes, p_except: except ?? null })).map((r) => [r.dentist_id, r.state]))

/** Changes a status only if nobody else changed it first. */
export async function setStatus(id, from, to, reason = null) {
  const rows = unwrap(await supabase.from('appointments').update({ status: to, cancelled_reason: reason }).eq('id', id).eq('status', from).select('id'))
  if (!rows.length) throw new Error('not_pending')
}

export const addBooking = async (branch, v, force) =>
  unwrap(await supabase.rpc('staff_add_booking', {
    p_branch: branch, p_source: v.source, p_starts_at: toISO(v.date, v.time), p_service_ids: [v.service], p_patient: v.patient,
    p_first: v.first, p_last: v.last, p_phone: v.phone || null, p_consent: v.consent, p_consent_version: CONSENT_VERSION, p_force: force, p_dentist: v.dentist || null,
  }))

/** Emails the patient, logs it, and returns the words to show staff. */
export async function emailPatient(clinicId, b, kind, reason) {
  if (!b.email) return 'There’s no email on file, so please call or text the patient.'
  const ok = await notifyPatient(b, kind, reason)
  await supabase.from('notification_log').insert({ clinic_id: clinicId, appointment_id: b.id, channel: 'email', event: kind, recipient: b.email, status: ok ? 'sent' : 'failed' })
  return ok ? 'Email sent.' : 'The email didn’t send, so please call or text the patient.'
}

// ---------- Patients ----------

export const PAGE = 50
/** dentist: '' = all, 'none' = not assigned yet, or a dentist's id */
export const getPatients = async (search, page, dentist = '') =>
  unwrap(await supabase.rpc('staff_patients', { p_search: search, p_limit: PAGE, p_offset: page * PAGE, p_dentist: dentist && dentist !== 'none' ? dentist : null, p_unassigned: dentist === 'none' }))
/** { all, none, [dentist id]: number of patients } */
export async function getPatientCounts() {
  const rows = unwrap(await supabase.rpc('patient_counts'))
  return { all: rows.reduce((n, r) => n + r.patients, 0), ...Object.fromEntries(rows.map((r) => [r.dentist_id ?? 'none', r.patients])) }
}
/** { [patient id]: dentist id } */
export const getUsualDentists = async (ids) =>
  Object.fromEntries(unwrap(await supabase.from('patients').select('id,dentist_id').in('id', ids)).map((p) => [p.id, p.dentist_id]))
export const assignDentist = async (id, dentist) => unwrap(await supabase.from('patients').update({ dentist_id: dentist || null }).eq('id', id).select('id').single())

export async function getPatient(id) {
  const [p, a] = await Promise.all([
    supabase.from('patients').select('id,first_name,last_name,birthdate,sex,phone,email,address,hmo,guardian_name,dentist_id,created_at').eq('id', id).maybeSingle(),
    supabase.from('appointments').select(COLS).eq('patient_id', id).order('starts_at', { ascending: false }).limit(200),
  ])
  return { patient: unwrap(p), visits: unwrap(a).map(toBooking) }
}
export async function savePatient(id, values, { clinicId, branchId }) {
  const row = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim() || null]))
  const q = id ? supabase.from('patients').update(row).eq('id', id) : supabase.from('patients').insert({ ...row, clinic_id: clinicId, branch_id: branchId })
  return unwrap(await q.select('id').single()).id
}
/** Deletes the patient and all their bookings (dentist only). */
export const deletePatient = async (id) => unwrap(await supabase.rpc('delete_patient', { p_patient: id }))

/** Alert labels every staff member may see: 'allergy', 'pregnancy', 'medical'. Never the details. */
export const getAlerts = async (id) => unwrap(await supabase.rpc('patient_alert_flags', { p_patient: id })) ?? []

// ---------- Medical records (dentist, with the PIN entered) ----------

export const getClinical = async (id) => unwrap(await supabase.rpc('get_clinical', { p_patient: id }))
/** Returns null when the PIN is wrong. */
export const unlock = async (pin) => unwrap(await supabase.rpc('unlock_clinical', { p_pin: pin }))
export const keepOpen = async () => unwrap(await supabase.rpc('keep_clinical'))
export const lockRecords = async () => unwrap(await supabase.rpc('lock_clinical'))
export const hasPin = async () => unwrap(await supabase.rpc('has_clinical_pin'))
/** Returns false when the current PIN is wrong. */
export const setPin = async (pin, current) => unwrap(await supabase.rpc('set_clinical_pin', { p_pin: pin, p_current: current }))
export const saveTeeth = async (id, teeth) => unwrap(await supabase.rpc('save_teeth', { p_patient: id, p_teeth: teeth }))
export const saveMedicalHistory = async (id, h) => unwrap(await supabase.rpc('save_medical_history', { p_patient: id, h }))
export const saveVisitNote = async (id, note, v) =>
  unwrap(await supabase.rpc('save_visit_note', { p_patient: id, p_note: note, p_day: v.day || null, p_subjective: v.subjective, p_objective: v.objective, p_assessment: v.assessment, p_plan: v.plan }))

// ---------- Money and braces ----------
// The database does the sums and refuses anything that doesn't add up.

export const getAccount = async (id) => unwrap(await supabase.rpc('get_account', { p_patient: id }))
export const addFee = async (v) => unwrap(await supabase.rpc('add_fee', v))
export const addPayment = async (v) => unwrap(await supabase.rpc('add_payment', v))
export const startBraces = async (v) => unwrap(await supabase.rpc('start_braces', v))
export const bracesVisit = async (v) => unwrap(await supabase.rpc('braces_visit', v))
export const setNextAdjustment = async (id, date) => unwrap(await supabase.rpc('set_next_adjustment', { p_contract: id, p_date: date }))
export const editBraces = async (id, total, monthly, note, status) =>
  unwrap(await supabase.rpc('edit_braces', { p_contract: id, p_total: total, p_monthly: monthly, p_note: note, p_status: status }))
export const voidPayment = async (id, reason) => unwrap(await supabase.rpc('void_payment', { p_payment: id, p_reason: reason }))
export const voidFee = async (id, reason) => unwrap(await supabase.rpc('void_fee', { p_bill: id, p_reason: reason }))
export const getBracesCalendar = async (from, to) => unwrap(await supabase.rpc('braces_calendar', { p_from: from, p_to: to }))
export const getMoneyToday = async () => unwrap(await supabase.rpc('money_today'))

// ---------- Treatment plans ----------
// All staff get names, progress and prices. Teeth and treatments need the dentist's PIN (the database checks).

export const getBalance = async (id) => Number(unwrap(await supabase.rpc('patient_balance', { p_patient: id })))
export const getPlanSummaries = async (id) => unwrap(await supabase.rpc('plan_summaries', { p_patient: id }))
export const getPlans = async (id) => unwrap(await supabase.rpc('get_plans', { p_patient: id }))
export const getEstimate = async (plan) => unwrap(await supabase.rpc('plan_estimate', { p_plan: plan }))
export const createPlan = async (v) => unwrap(await supabase.rpc('create_plan', v))
export const editPlan = async (id, title, dentist, day) => unwrap(await supabase.rpc('edit_plan', { p_plan: id, p_title: title, p_dentist: dentist, p_day: day }))
export const addPlanItem = async (v) => unwrap(await supabase.rpc('add_plan_item', v))
export const setItemPrice = async (id, price) => unwrap(await supabase.rpc('set_plan_item_price', { p_item: id, p_price: price }))
export const completeItem = async (id) => unwrap(await supabase.rpc('complete_plan_item', { p_item: id }))
export const undoItem = async (id) => unwrap(await supabase.rpc('undo_plan_item', { p_item: id }))
export const cancelItem = async (id, reason) => unwrap(await supabase.rpc('cancel_plan_item', { p_item: id, p_reason: reason }))

// ---------- Clinic and settings ----------

export async function getClinic() {
  const clinic = unwrap(await supabase.from('clinics').select('id').eq('slug', CLINIC).single())
  const branch = unwrap(await supabase.from('branches').select('id').eq('clinic_id', clinic.id).eq('is_active', true).order('name').limit(1).single())
  const [s, h, d] = await Promise.all([
    supabase.from('services').select('id,name,duration_min,price_from,is_braces').eq('clinic_id', clinic.id).eq('is_active', true).order('sort_order'),
    supabase.from('working_hours').select('id,weekday,opens,closes,slot_min,capacity').eq('branch_id', branch.id).is('dentist_id', null),
    supabase.from('staff').select('user_id,full_name,is_active').in('role', ['dentist', 'owner']).order('created_at').order('user_id'),
  ])
  return { clinicId: clinic.id, branchId: branch.id, services: unwrap(s), hours: unwrap(h), dentists: unwrap(d).map((x) => ({ id: x.user_id, name: x.full_name, active: x.is_active })) }
}

/** Closed times that end after `from` (and start before `to`, if given). */
export async function getClosed(branch, from, to) {
  let q = supabase.from('blocked_times').select('id,dentist_id,starts_at,ends_at,reason').eq('branch_id', branch).gt('ends_at', from).order('starts_at')
  if (to) q = q.lt('starts_at', to)
  return unwrap(await q)
}
/** dentist '' = the whole clinic. Returns how many bookings are still in that time. */
export async function addClosed(branch, starts, ends, reason, dentist) {
  unwrap(await supabase.from('blocked_times').insert({ branch_id: branch, starts_at: starts, ends_at: ends, reason: reason || null, dentist_id: dentist || null }))
  let q = supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('branch_id', branch)
    .in('status', ['pending', 'confirmed']).lt('starts_at', ends).gt('ends_at', starts)
  if (dentist) q = q.eq('dentist_id', dentist)
  const { count } = await q
  return count ?? 0
}
export const removeClosed = async (id) => unwrap(await supabase.from('blocked_times').delete().eq('id', id))

export async function saveHours(branch, rows, base, chairs) {
  for (const [weekday, r] of rows.entries()) {
    const t = { opens: r.opens, closes: r.closes, capacity: chairs }
    if (r.id && !r.open) unwrap(await supabase.from('working_hours').delete().eq('id', r.id))
    else if (r.id) unwrap(await supabase.from('working_hours').update(t).eq('id', r.id))
    else if (r.open) unwrap(await supabase.from('working_hours').insert({ ...t, branch_id: branch, weekday, slot_min: base?.slot_min ?? 60 }))
  }
}
export const saveService = async (id, values) => unwrap(await supabase.from('services').update(values).eq('id', id))

export const getStaff = async () => unwrap(await supabase.from('staff').select('user_id,role,full_name,is_active').order('full_name'))
/** Creates the login and adds them to the staff list, through the `add-staff` function inside Supabase. */
export async function addStaff(v) {
  const { data, error } = await supabase.functions.invoke('add-staff', { body: v })
  if (!error) return data
  if (error.name === 'FunctionsHttpError') {
    const body = await error.context.json().catch(() => null)
    throw new Error(body?.error ?? 'no_function')
  }
  throw new Error('no_function')
}
export const setPassword = async (password) => {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(error.code ?? error.message)
}
export const setStaffActive = async (id, on) => unwrap(await supabase.rpc('set_staff_active', { p_user: id, p_active: on }))

// ---------- Time clock ----------

export const getClockBoard = async () => unwrap(await supabase.rpc('clock_board'))
/** Returns the time the server saved. */
export const clock = async (key, person, kind, photo) => unwrap(await supabase.rpc('clock', { p_key: key, p_person: person, p_kind: kind, p_photo: photo }))
export const getClockDay = async (day) => unwrap(await supabase.rpc('clock_day', { p_day: day }))
export const getClockHours = async (from, to) => unwrap(await supabase.rpc('clock_hours', { p_from: from, p_to: to }))
export const fixShift = async (id, person, timeIn, timeOut, reason, isVoid) =>
  unwrap(await supabase.rpc('fix_shift', { p_shift: id, p_person: person, p_in: timeIn, p_out: timeOut, p_reason: reason, p_void: isVoid }))
/** Dentist only. kind: 'in' | 'out'. The hours stay. */
export const deleteShiftPhoto = async (id, kind) => unwrap(await supabase.rpc('delete_shift_photo', { p_shift: id, p_kind: kind }))
export const saveClockPerson = async (id, name, active) => unwrap(await supabase.rpc('save_clock_person', { p_id: id, p_name: name, p_active: active }))
