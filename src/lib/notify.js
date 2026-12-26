// Booking emails via EmailJS (clinic's Gmail). Free plan: 200 emails/month.
//
// Emails must NEVER block, fail or undo a booking: every function catches its own errors
// and returns true (sent) or false (skipped or failed).
// Only the template fields below are sent; no other patient data.

import emailjs from '@emailjs/browser'
import { formatDate, formatTime } from './slots'

const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID
const TEMPLATE_CLINIC = import.meta.env.VITE_EMAILJS_TEMPLATE_CLINIC
const TEMPLATE_PATIENT = import.meta.env.VITE_EMAILJS_TEMPLATE_PATIENT
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY

const configured = Boolean(SERVICE_ID && TEMPLATE_CLINIC && TEMPLATE_PATIENT && PUBLIC_KEY)
if (configured) emailjs.init({ publicKey: PUBLIC_KEY })

// Local mobile format, as patients would dial it (clinic.phone is the +63 version).
const CLINIC_PHONE = '0945 839 0927'

const PATIENT_EMAILS = {
  received: {
    subject: 'We got your booking request – The Happy Curve Dental Clinic',
    message: `Thanks for booking with us! We'll confirm your appointment shortly. If you need to change it, call or text ${CLINIC_PHONE}.`,
  },
  declined: {
    subject: 'About your booking request – The Happy Curve Dental Clinic',
    message: `Sorry, we can't confirm this booking. To choose another time, visit our website or call ${CLINIC_PHONE}.`,
  },
  confirmed: {
    subject: 'Your appointment is confirmed – The Happy Curve Dental Clinic',
    message: `Your appointment is confirmed. Please arrive 10 minutes early. If you can't make it, let us know at ${CLINIC_PHONE}.`,
  },
  cancelled: {
    subject: 'Your appointment was cancelled – The Happy Curve Dental Clinic',
    message: `Your appointment has been cancelled. To book a new time, visit our website or call ${CLINIC_PHONE}.`,
  },
}

const when = (b) => ({
  date: formatDate(b.date, { weekday: 'long', month: 'long', day: 'numeric' }), // Monday, December 8
  time: formatTime(b.time), // 10:00 AM
})

async function send(template, params) {
  if (!configured) {
    console.warn('EmailJS is not configured (VITE_EMAILJS_* missing); email skipped.')
    return false
  }
  try {
    await emailjs.send(SERVICE_ID, template, params)
    return true
  } catch (err) {
    console.error('EmailJS send failed', err?.status, err?.text)
    return false
  }
}

// booking: { name, phone, email, service, date, time, notes, patientName? }
export async function notifyClinicNewBooking(booking) {
  try {
    // When someone books for another person, show both so staff know who is coming.
    const patient = booking.patientName ? `${booking.patientName} (booked by ${booking.name})` : booking.name
    return await send(TEMPLATE_CLINIC, {
      patient_name: patient,
      phone: booking.phone,
      patient_email: booking.email,
      service: booking.service,
      ...when(booking),
      notes: booking.notes?.trim() || '—',
    })
  } catch {
    return false
  }
}

// kind: 'received' | 'confirmed' | 'declined' | 'cancelled'. Sent to the contact person (booking.email).
// reason is optional and goes before the message.
export async function notifyPatient(booking, kind, reason = '') {
  try {
    const copy = PATIENT_EMAILS[kind]
    if (!copy || !booking.email) return false
    return await send(TEMPLATE_PATIENT, {
      patient_name: booking.name,
      patient_email: booking.email,
      subject: copy.subject,
      message: [reason, copy.message].filter(Boolean).join(' '),
      service: booking.service,
      ...when(booking),
    })
  } catch {
    return false
  }
}
