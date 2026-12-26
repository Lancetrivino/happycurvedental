// Opening hours, closed days and starting prices that staff set in Admin → Settings.
// The values in src/data are the fallback, used until this loads or if it can't.

import { useSyncExternalStore } from 'react'
import { bookingConfig } from '../data/clinic'
import { categories } from '../data/services'
import { supabase, unwrap } from './supabase'

export const CLINIC = 'happy-curve' // this clinic's slug in the database

let version = 0
const listeners = new Set()

export async function loadClinicInfo() {
  const info = unwrap(await supabase.rpc('website_info', { p_clinic: CLINIC }))
  if (Object.keys(info.hours).length) {
    bookingConfig.hours = info.hours
    bookingConfig.slotMinutes = info.slot_min
  }
  for (const c of categories) {
    for (const s of c.services) {
      if (info.prices[s.slug] != null) s.prices = [{ label: 'Price', amount: Number(info.prices[s.slug]), from: true }]
    }
  }
  version += 1
  listeners.forEach((fn) => fn())
  return info
}

/** Re-renders the site once the live hours and prices have loaded. */
export const useClinicInfo = () =>
  useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn) }, () => version)
