// Helpers for the staff dashboard (/admin): clinic-time dates, quick date ranges and CSV export.
// Everything runs in the browser; nothing is sent anywhere.

import { STATUS } from './status'
import { formatTime, fromDateKey, toDateKey } from './slots'

const TZ = 'Asia/Manila'

// Today's date at the clinic as YYYY-MM-DD, whatever time zone the staff device is set to.
export const manilaToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export const addDays = (key, n) => {
  const d = fromDateKey(key)
  d.setDate(d.getDate() + n)
  return toDateKey(d)
}

// Quick ranges for the date filter. from/to are inclusive YYYY-MM-DD; '' means open-ended.
export function quickRange(kind, today = manilaToday()) {
  const d = fromDateKey(today)
  switch (kind) {
    case 'upcoming':
      return { from: today, to: '' }
    case 'week': {
      const monday = addDays(today, -((d.getDay() + 6) % 7)) // weeks start on Monday
      return { from: monday, to: addDays(monday, 6) }
    }
    case 'month': {
      const first = toDateKey(new Date(d.getFullYear(), d.getMonth(), 1))
      const last = toDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
      return { from: first, to: last }
    }
    case 'past':
      return { from: '', to: addDays(today, -1) }
    default:
      return { from: '', to: '' }
  }
}

// created_at (UTC timestamp) → "2026-12-16 14:05" in clinic time.
function bookedAt(iso) {
  if (!iso) return ''
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  )
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

// One CSV cell. Quotes values with commas, quotes or line breaks (doubling inner quotes).
// Values starting with = + - @ get a leading apostrophe so Excel never runs patient-typed text
// as a formula (names and notes come from the public booking form).
function cell(value) {
  let s = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const HEADERS = ['Date', 'Time', 'Status', 'Name', 'Patient type', 'HMO', 'Phone', 'Email', 'Service', 'Notes', 'Booked at', 'Reference', 'Dentist']

export function bookingsToCsv(bookings) {
  const rows = bookings.map((b) => [
    b.date,
    formatTime(b.time),
    STATUS[b.status].label,
    // When someone booked for another person, keep both names (phone/email are the contact's).
    b.patientName ? `${b.patientName} (booked by ${b.name})` : b.name,
    { existing: 'Returning', new: 'First visit' }[b.patientType] ?? '',
    b.hmo || 'None',
    b.phone,
    b.email,
    b.service,
    b.notes,
    bookedAt(b.createdAt),
    b.ref,
    b.dentist,
  ])
  return [HEADERS, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

// Saves the CSV with a UTF-8 BOM so Excel shows ₱ and ñ correctly.
export function downloadCsv(bookings, today = manilaToday()) {
  const blob = new Blob(['﻿', bookingsToCsv(bookings)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `happycurve-bookings-${today}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
