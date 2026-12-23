// Booking data layer, backed by Supabase (clinic's project, Singapore).
//
// Pages only call these functions, so the database details stay in this file.
// Security lives in the database (Row Level Security, see supabase/001_booking_schema.sql):
// the public can only INSERT bookings and read blocked dates; only staff can read or change bookings.
// Every error thrown here is a readable message, never a raw Supabase error.

import { supabase } from './supabase'

const GENERIC = 'Something went wrong. Please try again or call us.'

// Database row → the shape the pages use.
const toBooking = (r) => ({
  id: r.id,
  createdAt: r.created_at,
  status: r.status,
  // name/phone/email are always the contact person. patientName and relationship are
  // set only when someone books for another person (empty means the contact is the patient).
  patientName: r.patient_name || '',
  relationship: r.relationship || '',
  patientType: r.patient_type || '',
  hmo: r.hmo || '',
  name: r.name,
  phone: r.phone,
  email: r.email,
  service: r.service,
  date: r.date,
  time: r.time,
  notes: r.notes || '',
  consent: r.consent,
})

// ---------- Public (patient) functions ----------

// Returns only how many bookings each time has on a date, never patient details.
export async function getTakenTimes(date) {
  const { data, error } = await supabase.rpc('get_taken_times', { p_date: date })
  if (error) throw new Error("Couldn't load the available times. Please refresh the page.")
  const counts = {}
  for (const row of data ?? []) counts[row.time] = Number(row.taken) || 0
  return counts
}

export async function getBlockedDates() {
  const { data, error } = await supabase.from('blocked_dates').select('date, reason').order('date')
  if (error) throw new Error("Couldn't load the closed days. Please refresh the page.")
  return data.map((d) => ({ date: d.date, reason: d.reason || '' }))
}

export async function createBooking(input) {
  // Only columns that exist in the bookings table. Never spread input: extra keys
  // (e.g. capacity, which stays front-end only) make PostgREST reject the insert (PGRST204).
  // The unique index on (date, time) is what prevents double booking.
  const row = {
    status: 'pending',
    consent: true,
    name: String(input.name ?? '').trim(),
    phone: String(input.phone ?? '').replace(/[\s-]/g, ''),
    email: String(input.email ?? '').trim(),
    service: String(input.service ?? '').trim(),
    date: input.date,
    time: input.time,
    notes: String(input.notes ?? '').trim(),
    // Booking for someone else: who the patient is (empty when the contact is the patient).
    patient_name: String(input.patientName ?? '').trim(),
    relationship: String(input.relationship ?? '').trim(),
    patient_type: input.patientType === 'existing' ? 'existing' : 'new',
    hmo: String(input.hmo ?? '').trim().slice(0, 80),
  }
  // No .select() after insert: the public isn't allowed to read bookings back.
  const { error } = await supabase.from('bookings').insert(row)
  if (!error) return
  console.error('createBooking failed', { code: error.code, message: error.message, details: error.details, hint: error.hint })
  // Spam limits from supabase/002_booking_rate_limits.sql raise these messages.
  const msg = String(error.message ?? '')
  if (msg.includes('too_many_bookings')) throw new Error('You already have upcoming bookings with us. Please call 0945 839 0927 to add more.')
  if (msg.includes('rate_limited')) throw new Error("We're receiving a lot of requests right now. Please try again in a few minutes or call us.")
  if (error.code === '23505') throw new Error('That time was just booked. Please pick another time.')
  if (error.code === '23514') throw new Error('Some details look invalid. Please check your mobile number and email.')
  if (error.code === '42501') throw new Error("That day isn't available. Please pick another date.")
  throw new Error(GENERIC)
}

// ---------- Staff (admin) functions ----------
// Staff sign in with their own Supabase Auth email + password and must be listed in the staff table.

async function isStaff(userId) {
  const { data, error } = await supabase.from('staff').select('user_id').eq('user_id', userId).maybeSingle()
  return !error && Boolean(data)
}

export async function adminSignIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) {
    if (error.status === 400) throw new Error('Wrong email or password.')
    throw new Error("Couldn't sign in. Check your connection and try again.")
  }
  if (!(await isStaff(data.user.id))) {
    await supabase.auth.signOut()
    throw new Error("This account doesn't have staff access.")
  }
}

export async function adminIsSignedIn() {
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  return Boolean(user) && (await isStaff(user.id))
}

export async function adminSignOut() {
  await supabase.auth.signOut()
}

export async function listBookings() {
  const { data, error } = await supabase.from('bookings').select('*').order('date').order('time')
  if (error) throw new Error("Couldn't load bookings. Try refreshing, or sign in again.")
  return data.map(toBooking)
}

export async function updateBookingStatus(id, status) {
  const { error } = await supabase.from('bookings').update({ status }).eq('id', id)
  if (error) throw new Error(
    error.code === '23505'
      ? 'Another booking already has that time, so this one can’t be reopened.'
      : "Couldn't update the booking. Please try again."
  )
}

export async function deleteBooking(id) {
  const { error } = await supabase.from('bookings').delete().eq('id', id)
  if (error) throw new Error("Couldn't delete the booking. Please try again.")
}

export async function addBlockedDate(date, reason = '') {
  // upsert so blocking a day that's already blocked just updates the reason.
  const { error } = await supabase.from('blocked_dates').upsert({ date, reason })
  if (error) throw new Error("Couldn't block that day. Please try again.")
}

export async function removeBlockedDate(date) {
  const { error } = await supabase.from('blocked_dates').delete().eq('date', date)
  if (error) throw new Error("Couldn't unblock that day. Please try again.")
}
