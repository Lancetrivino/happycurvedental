# The Happy Curve Dental Clinic — website

React + Vite + Tailwind website with online booking and a staff dashboard for
The Happy Curve Dental Clinic, Unit 1A, CDA Building, Galicia III, Mendez, Cavite.

## Run it on your computer

1. Install [Node.js](https://nodejs.org) (version 20 or newer).
2. In this folder, run:

```bash
npm install
cp .env.example .env.local   # then fill in the clinic's own Supabase and EmailJS keys
npm run dev
```

3. Open http://localhost:5173 (staff dashboard: http://localhost:5173/admin)

## Set up the database (once)

In the clinic's own Supabase project (`dental-clinic-system`), SQL Editor → New query:

1. `supabase/clinic-system/1-setup.sql` (only in a new, empty project; already done for Happy Curve)
2. `supabase/clinic-system/2-website.sql`
3. `supabase/clinic-system/3-delete-patient.sql`
4. `supabase/clinic-system/4-patient-records.sql`
5. `supabase/clinic-system/5-chart-surgery.sql`
6. `supabase/clinic-system/6-payments-braces.sql`
7. `supabase/clinic-system/7-dentists-time-clock.sql`
8. `supabase/clinic-system/8-delete-clock-photo.sql`
9. `supabase/clinic-system/9-treatment-plans.sql`

Then deploy `supabase/functions/add-staff/index.ts` as an Edge Function named `add-staff` (Verify JWT off).
It creates logins for new staff; the secret key stays inside Supabase.

Then add a staff login (Authentication → Users) and add that person to the `staff` table. After the first
dentist, add everyone else in Admin → Settings → Staff.

`supabase/happy-curve-setup.sql` is the previous booking database. It's kept only as a backup.

## Settings the site needs

In `.env.local` and in Cloudflare: `VITE_CLINIC_DB_URL`, `VITE_CLINIC_DB_KEY` (publishable key only) and the four
`VITE_EMAILJS_*` values. The build stops if the database values are missing. The GitHub keep-alive job needs the
secrets `CLINIC_DB_URL` and `CLINIC_DB_KEY`.

## How it fits together

- `src/pages/Book.jsx` is the public booking page. It saves requests through `src/lib/bookingStore.js`.
- `src/admin/` is the staff side at `/admin`: dashboard, requests, schedule, patients and settings.
- The public can only call `website_info`, `website_full_times` and `website_booking`. Everything else needs a staff login.
- Treatment plans (`src/admin/plans.jsx`, patient page → Treatment plans): all staff see each plan's name, dentist, date,
  progress and prices. Tooth numbers and treatments need the dentist's PIN, and the database enforces it: nobody reads the
  plan tables directly. Marking a treatment done adds its fee once (named "Treatment plan: plan name", so receptionists
  don't see the treatment in Payments). Done can be undone on the same day while nothing is paid on that fee. Treatments
  are cancelled with a reason, never deleted. The printed estimate uses the browser's Print / Save as PDF.

## Where to edit things

- **Prices**, opening hours, days off and staff: Admin → Settings
- Service names and descriptions: `src/data/services.js` (each slug must match `web_slug` in the database)
- Address, phone, social links, clinic hours and booking slots: `src/data/clinic.js`
- Dentist profile: `src/sections/Dentists.jsx`
- Photos: put them in `public/images/` with these names (until then, the site shows branded stand-ins):
  `reception.webp`, `treatment-room.webp`, `dr-olivar.webp`, `root-canal.webp`, `braces.webp`
- Before/after results: `src/data/results.js` · Reviews: `src/data/reviews.js`
- Colors and fonts: `tailwind.config.js` and `src/index.css`
