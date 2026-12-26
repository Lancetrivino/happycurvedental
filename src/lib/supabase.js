import { createClient } from '@supabase/supabase-js'

// The clinic system database (Supabase project `dental-clinic-system`).
// Public (anon / publishable) key only. Row Level Security is what protects the data.
// NEVER put the service_role / secret key in the front end.
//
// These names are new on purpose: the old VITE_SUPABASE_* values point to the previous
// booking database, so both can sit side by side in .env.local and Cloudflare.
const url = import.meta.env.VITE_CLINIC_DB_URL
const anonKey = import.meta.env.VITE_CLINIC_DB_KEY

if (!url || !anonKey) {
  throw new Error('The database is not configured: add VITE_CLINIC_DB_URL and VITE_CLINIC_DB_KEY to .env.local, then restart npm run dev.')
}

export const supabase = createClient(url, anonKey)

/** Returns the data, or throws an error whose message is the database's own code (see errorText in admin/api.js). */
export function unwrap({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}
