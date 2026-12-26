// Data layer for the public booking page (/book). Staff functions are in src/admin/api.js.
//
// Bookings go into the clinic system database as "pending" and wait for staff approval.
// The public can't read or write any table: it can only call three database functions
// (supabase/clinic-system/2-website.sql), which check every booking again.
// Every error thrown here is a readable message, never a raw database error.

import { CLINIC, loadClinicInfo } from './clinicInfo'
import { supabase } from './supabase'

const CONSENT_VERSION = '2026-12' // change this whenever the privacy policy changes

// Times that can't be booked on a date, as { '09:00': 999 }. Never any patient details.
export async function getTakenTimes(date) {
  const { data, error } = await supabase.rpc('website_full_times', { p_clinic: CLINIC, p_day: date })
  if (error) throw new Error("Couldn't load the available times. Please refresh the page.")
  return Object.fromEntries((data ?? []).map((time) => [time, 999]))
}

// Fully closed days. This also loads the current opening hours, so the calendar uses them.
export async function getBlockedDates() {
  try {
    const { closed_days: days } = await loadClinicInfo()
    return days.map((date) => ({ date }))
  } catch {
    throw new Error("Couldn't load the closed days. Please refresh the page.")
  }
}

const MESSAGES = {
  too_many_bookings: 'You already have upcoming bookings with us. Please call 0945 839 0927 to add more.',
  rate_limited: "We're receiving a lot of requests right now. Please try again in a few minutes or call us.",
  slot_taken: 'That time was just booked. Please pick another time.',
  closed: "That time isn't available. Please pick another date or time.",
  bad_details: 'Some details look invalid. Please check your name, mobile number and email.',
}

export async function createBooking(input) {
  const forOther = Boolean(input.patientName?.trim())
  const { error } = await supabase.rpc('website_booking', {
    p_clinic: CLINIC,
    p_day: input.date,
    p_time: input.time,
    p_services: input.services,
    p_name: forOther ? input.patientName : input.name, // the patient
    p_phone: input.phone,
    p_email: input.email.trim(),
    p_first_visit: input.patientType !== 'existing',
    p_hmo: input.hmo.slice(0, 80),
    p_contact_name: forOther ? input.name : null, // who booked, if not the patient
    p_relationship: forOther ? input.relationship : null,
    p_note: input.notes.slice(0, 500),
    p_consent: input.consent,
    p_consent_version: CONSENT_VERSION,
  })
  if (!error) return
  console.error('createBooking failed', error.code, error.message)
  throw new Error(MESSAGES[error.message] ?? 'Something went wrong. Please try again or call us.')
}
