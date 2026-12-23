-- The Happy Curve Dental Clinic: complete booking database setup (tables, security and spam limits)
-- Run ONCE in the clinic's own Supabase project: SQL Editor → New query → paste this whole file → Run.
--
-- What this creates:
--   bookings       patient appointment requests
--   blocked_dates  holidays / days off (patients can't book these)
--   staff          which logged-in users are clinic staff
-- Security (Data Privacy Act): the public can only SUBMIT bookings and see which
-- times are taken. Only signed-in staff can read, change or delete bookings.

-- ---------- Tables ----------

create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  status      text not null default 'pending'
              check (status in ('pending', 'confirmed', 'done', 'no-show', 'cancelled')),
  name        text not null check (char_length(name) between 1 and 120),
  phone       text not null check (phone ~ '^(\+63|0)9[0-9]{9}$'),
  email       text not null check (char_length(email) <= 200 and email like '%_@_%._%'),
  service     text not null check (char_length(service) between 1 and 300),
  date        date not null,
  "time"      text not null check ("time" ~ '^[0-2][0-9]:[0-5][0-9]$'),
  notes       text not null default '' check (char_length(notes) <= 500),
  consent     boolean not null check (consent = true),
  -- Booking for someone else (empty when the contact person is the patient)
  patient_name text not null default '' check (char_length(patient_name) <= 120),
  relationship text not null default '' check (char_length(relationship) <= 40),
  -- First visit or returning patient, and HMO (optional)
  patient_type text not null default 'new' check (patient_type in ('new', 'existing')),
  hmo          text not null default '' check (char_length(hmo) <= 80)
);

-- One patient per time slot (ignores cancelled bookings). This is what stops double booking.
create unique index if not exists bookings_one_per_slot
  on public.bookings (date, "time")
  where status <> 'cancelled';

create index if not exists bookings_date_idx on public.bookings (date);

create table if not exists public.blocked_dates (
  date    date primary key,
  reason  text not null default '' check (char_length(reason) <= 120)
);

create table if not exists public.staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ---------- Helper: is the signed-in user a staff member? ----------

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = (select auth.uid()));
$$;

revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- ---------- Public helper: which times are taken on a date (no patient details) ----------

create or replace function public.get_taken_times(p_date date)
returns table ("time" text, taken integer)
language sql
stable
security definer
set search_path = ''
as $$
  select b."time", count(*)::integer
  from public.bookings b
  where b.date = p_date and b.status <> 'cancelled'
  group by b."time";
$$;

revoke execute on function public.get_taken_times(date) from public;
grant execute on function public.get_taken_times(date) to anon, authenticated;

-- ---------- Row Level Security ----------

alter table public.bookings      enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.staff         enable row level security;

-- Bookings: anyone may submit a new pending booking for a future, non-blocked day.
create policy "Public can submit bookings"
  on public.bookings for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and consent = true
    and date > current_date
    and date <= current_date + 60
    and not exists (select 1 from public.blocked_dates d where d.date = bookings.date)
  );

-- Bookings: only staff can read, update or delete.
create policy "Staff can read bookings"
  on public.bookings for select
  to authenticated
  using ((select public.is_staff()));

create policy "Staff can update bookings"
  on public.bookings for update
  to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Staff can delete bookings"
  on public.bookings for delete
  to authenticated
  using ((select public.is_staff()));

-- Blocked dates: everyone can see them (the booking page hides those days); staff manage them.
create policy "Anyone can read blocked dates"
  on public.blocked_dates for select
  to anon, authenticated
  using (true);

create policy "Staff can add blocked dates"
  on public.blocked_dates for insert
  to authenticated
  with check ((select public.is_staff()));

create policy "Staff can change blocked dates"
  on public.blocked_dates for update
  to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Staff can remove blocked dates"
  on public.blocked_dates for delete
  to authenticated
  using ((select public.is_staff()));

-- Staff table: a signed-in user can only check their own row (used to confirm staff access).
create policy "Users can see their own staff row"
  on public.staff for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------- API access (auto-grant is off, so grant exactly what's needed) ----------

grant insert on public.bookings to anon, authenticated;
grant select, update, delete on public.bookings to authenticated;
grant select on public.blocked_dates to anon, authenticated;
grant insert, update, delete on public.blocked_dates to authenticated;
grant select on public.staff to authenticated;

-- ---------- After running this ----------
-- 1. Authentication → Users → Add user → Create new user (staff email + password, tick "Auto confirm").
-- 2. Make them staff (replace the email):
--      insert into public.staff (user_id)
--      select id from auth.users where email = 'staff@example.com';

-- =====================================================================
-- Spam protection (same file, runs in the same go)
-- =====================================================================
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 001_booking_schema.sql).
--
-- The booking form is public, so someone could flood it with fake bookings to fill the
-- clinic's schedule or use up the free email quota. This adds limits inside the database,
-- where they can't be bypassed from the browser:
--   * max 3 upcoming (pending/confirmed) bookings per mobile number
--   * max 3 upcoming (pending/confirmed) bookings per email address
--   * max 20 new bookings across the whole site in any 10 minutes
-- The website shows a friendly message when a limit is hit (error messages below).

create or replace function public.limit_booking_spam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.bookings b
    where b.phone = new.phone
      and b.status in ('pending', 'confirmed')
      and b.date >= current_date
  ) >= 3 then
    raise exception 'too_many_bookings'
      using errcode = 'P0001', hint = 'This mobile number already has 3 upcoming bookings.';
  end if;

  if (
    select count(*) from public.bookings b
    where lower(b.email) = lower(new.email)
      and b.status in ('pending', 'confirmed')
      and b.date >= current_date
  ) >= 3 then
    raise exception 'too_many_bookings'
      using errcode = 'P0001', hint = 'This email already has 3 upcoming bookings.';
  end if;

  if (
    select count(*) from public.bookings b
    where b.created_at > now() - interval '10 minutes'
  ) >= 20 then
    raise exception 'rate_limited'
      using errcode = 'P0001', hint = 'Too many bookings in a short time.';
  end if;

  return new;
end;
$$;

revoke execute on function public.limit_booking_spam() from public, anon, authenticated;

drop trigger if exists bookings_limit_spam on public.bookings;
create trigger bookings_limit_spam
  before insert on public.bookings
  for each row execute function public.limit_booking_spam();

-- Speeds up the per-phone and per-email checks.
create index if not exists bookings_phone_idx on public.bookings (phone);
create index if not exists bookings_email_lower_idx on public.bookings (lower(email));
create index if not exists bookings_created_at_idx on public.bookings (created_at);
