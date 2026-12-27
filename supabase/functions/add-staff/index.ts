// Creates a login for a new dentist or receptionist, so the clinic can add staff from Admin → Settings.
// Runs inside Supabase: the secret key stays there and is never in the website.
//
// Setup (once): Supabase → Edge Functions → Deploy a new function → Via Editor → name it `add-staff`,
// paste this file, deploy, then turn OFF "Verify JWT" in the function's settings (this code checks the person itself).

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })

function readKey(many: string, legacy: string) {
  try { const k = JSON.parse(Deno.env.get(many) ?? '')?.default; if (k) return k as string } catch { /* older project */ }
  return Deno.env.get(legacy) ?? ''
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'bad_details' })
  const url = Deno.env.get('SUPABASE_URL')!
  const secret = readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  const publicKey = readKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
  const person = req.headers.get('authorization') ?? ''

  let v: Record<string, unknown>
  try { v = await req.json() } catch { return reply(400, { error: 'bad_details' }) }
  const email = String(v.email ?? '').trim().toLowerCase(), name = String(v.name ?? '').trim(), password = String(v.password ?? ''), role = String(v.role ?? '')
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || name.length < 2 || name.length > 80 || !['dentist', 'receptionist'].includes(role)) return reply(400, { error: 'bad_details' })
  if (password.length < 8 || password.length > 72) return reply(400, { error: 'short_password' })

  // Everything below "as the person" uses their own sign-in, so the database decides what they may do.
  const asPerson = (path: string, body: unknown) =>
    fetch(`${url}/rest/v1/rpc/${path}`, { method: 'POST', headers: { apikey: publicKey, authorization: person, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const me = await asPerson('my_staff', {})
  const staff = me.ok ? await me.json() : null
  const row = Array.isArray(staff) ? staff[0] : staff
  if (!row?.user_id || !['dentist', 'owner'].includes(row.role)) return reply(403, { error: 'not_allowed' })

  // Older service_role keys are tokens and also go in the authorization header; new secret keys must not.
  const admin = { apikey: secret, 'content-type': 'application/json', ...(secret.startsWith('eyJ') ? { authorization: `Bearer ${secret}` } : {}) }
  const made = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) })
  const user = await made.json().catch(() => ({}))
  const existed = !made.ok && (user.error_code === 'email_exists' || made.status === 422)
  if (!made.ok && user.error_code === 'weak_password') return reply(400, { error: 'weak_password' })
  if (!made.ok && !existed) { console.error('create user failed', made.status, user.error_code ?? user.msg); return reply(502, { error: 'login_failed' }) }

  const added = await asPerson('add_staff_by_email', { p_email: email, p_name: name, p_role: role })
  if (added.ok) return reply(200, { ok: true, existed })
  if (!existed && user.id) await fetch(`${url}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: admin }) // leave nothing half done
  const problem = await added.json().catch(() => ({}))
  return reply(400, { error: problem.message ?? 'login_failed' })
})
