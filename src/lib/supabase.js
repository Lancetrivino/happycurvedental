import { createClient } from '@supabase/supabase-js'

// Public (anon / publishable) key only. Row Level Security is what protects the data.
// NEVER put the service_role key in the front end.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local (see .env.example), then restart npm run dev.'
  )
}

export const supabase = createClient(url, anonKey)
