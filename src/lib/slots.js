import { bookingConfig } from '../data/clinic'

const pad = (n) => String(n).padStart(2, '0')

// Local date as YYYY-MM-DD (avoids the UTC off-by-one from toISOString()).
export const toDateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const fromDateKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export const formatTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${pad(m)} ${suffix}`
}

export const formatDate = (key, opts = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  fromDateKey(key).toLocaleDateString('en-PH', opts)

// Time slots for a date (YYYY-MM-DD), using that weekday's opening hours.
export function slotsForDay(dateKey, config = bookingConfig) {
  const out = []
  const hours = dateKey ? config.hours[fromDateKey(dateKey).getDay()] : null
  if (!hours) return out
  for (let t = toMinutes(hours.open); t + config.slotMinutes <= toMinutes(hours.close); t += config.slotMinutes) {
    out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`)
  }
  return out
}

// Days a patient can pick: open days only, from tomorrow up to daysAhead, minus blocked dates.
export function bookableDates(blocked = [], config = bookingConfig) {
  const blockedSet = new Set(blocked.map((b) => b.date))
  const dates = []
  const today = new Date()
  for (let i = 1; i <= config.daysAhead; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
    const key = toDateKey(d)
    if (config.hours[d.getDay()] && !blockedSet.has(key)) dates.push(key)
  }
  return dates
}
