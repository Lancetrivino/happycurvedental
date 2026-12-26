-- Dental Clinic System: complete setup for The Happy Curve Dental Clinic
-- Run ONCE in a NEW, EMPTY Supabase project: SQL Editor -> New query -> paste everything -> Run.
-- Never run this in another project's database.
begin;

-- Dental Clinic System: core schema (Postgres / Supabase)
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Enums
create type staff_role as enum ('owner', 'dentist', 'receptionist');
create type appointment_status as enum ('pending', 'confirmed', 'checked_in', 'in_chair', 'completed', 'cancelled', 'no_show');
create type booking_source as enum ('online', 'walk_in', 'phone', 'staff');
create type sex as enum ('female', 'male', 'other', 'prefer_not_to_say');
create type chart_type as enum ('adult', 'child', 'braces_removal');
create type tooth_status as enum ('healthy', 'caries', 'restoration', 'crown', 'bridge', 'extraction', 'missing', 'impacted', 'root_canal', 'bracket');
create type plan_item_status as enum ('proposed', 'accepted', 'in_progress', 'completed', 'declined');
create type bill_status as enum ('open', 'paid', 'void');
create type payment_method as enum ('cash', 'gcash', 'maya', 'bank_transfer', 'card');
create type adjustment_status as enum ('scheduled', 'came_in', 'pay_later', 'missed');
create type contract_status as enum ('active', 'completed', 'cancelled');
create type document_kind as enum ('prescription', 'bill_statement', 'privacy_consent');
create type notify_channel as enum ('email');   -- EmailJS only; staff call or text patients themselves

-- Organisation
create table clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default now()
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  address text,
  phone text,
  is_active boolean not null default true
);

create table staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  clinic_id uuid not null references clinics(id),
  branch_id uuid references branches(id),          -- null = all branches
  role staff_role not null,
  full_name text not null,
  license_no text,                                  -- PRC licence, dentists only
  ptr_no text,                                      -- for prescriptions
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Short-lived unlock of clinical records after the dentist enters the PIN
create table clinical_unlocks (
  user_id uuid primary key references staff(user_id) on delete cascade,
  pin_hash text,                                    -- bcrypt of the dentist PIN; no policy exposes this table
  unlocked_until timestamptz not null default now(),
  failed_attempts int not null default 0,
  locked_until timestamptz
);

-- Services and schedule
create table services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  category text not null,
  name text not null,
  duration_min int not null default 60 check (duration_min between 15 and 480),
  price_from numeric(10,2),                          -- null = "ask for price"
  is_bookable_online boolean not null default true,
  is_braces boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table working_hours (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  dentist_id uuid references staff(user_id),         -- null = whole branch
  weekday int not null check (weekday between 0 and 6),  -- 0 = Sunday
  opens time not null,
  closes time not null,
  slot_min int not null default 60,
  capacity int not null default 1,
  check (closes > opens)
);

create table blocked_times (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  dentist_id uuid references staff(user_id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (ends_at > starts_at)
);

-- Patients
create table patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid references branches(id),
  first_name text not null,
  last_name text not null,
  birthdate date,
  sex sex,
  phone text not null,
  phone_normalized text generated always as (right(regexp_replace(phone, '\D', '', 'g'), 10)) stored,
  email text,
  address text,
  hmo text,
  guardian_name text,                                -- for minors
  merged_into uuid references patients(id),          -- set when a duplicate is merged
  created_at timestamptz not null default now()
);
create index patients_phone_idx on patients (clinic_id, phone_normalized);
create index patients_name_trgm on patients using gin ((lower(first_name || ' ' || last_name)) extensions.gin_trgm_ops);

-- Appointments (online bookings, walk-ins, phone)
create table appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid not null references branches(id),
  dentist_id uuid references staff(user_id),
  patient_id uuid references patients(id),           -- linked by staff on approval
  ref_code text not null unique,                     -- e.g. DC-7K4Q
  manage_token_hash text,                            -- sha256 of the private link token
  manage_token_expires timestamptz,
  status appointment_status not null default 'pending',
  source booking_source not null default 'online',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- what the patient typed (kept even after linking to a patient record)
  booked_name text not null check (char_length(booked_name) between 2 and 120),
  booked_phone text not null,
  booked_email text,
  booked_birthdate date,
  is_first_visit boolean,
  patient_note text check (char_length(patient_note) <= 500),
  consent_at timestamptz not null,                   -- Data Privacy Act consent
  consent_version text not null,
  approved_by uuid references staff(user_id),
  approved_at timestamptz,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index appointments_day_idx on appointments (branch_id, starts_at);
create index appointments_status_idx on appointments (clinic_id, status);

create table appointment_services (
  appointment_id uuid not null references appointments(id) on delete cascade,
  service_id uuid not null references services(id),
  primary key (appointment_id, service_id)
);

-- Clinical (dentist only)
create table medical_histories (
  patient_id uuid primary key references patients(id) on delete cascade,
  hypertension boolean not null default false,
  diabetes boolean not null default false,
  heart_condition boolean not null default false,
  bleeding_disorder boolean not null default false,
  pregnant boolean not null default false,
  asthma boolean not null default false,
  allergies text,
  medications text,
  other_notes text,
  updated_by uuid references staff(user_id),
  updated_at timestamptz not null default now()
);

create table visits (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid not null references branches(id),
  dentist_id uuid not null references staff(user_id),
  patient_id uuid not null references patients(id),
  appointment_id uuid references appointments(id),
  visited_at timestamptz not null default now()
);

create table clinical_notes (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references visits(id) on delete cascade,
  subjective text,
  objective text,
  assessment text,
  plan text,
  created_by uuid not null references staff(user_id),
  created_at timestamptz not null default now()
);

create table ortho_diagnoses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  dentist_id uuid not null references staff(user_id),
  malocclusion_class text,
  findings text,
  treatment_goal text,
  created_at timestamptz not null default now()
);

-- Dental chart: one row per change, newest row per tooth = current state
create table tooth_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  visit_id uuid references visits(id),
  chart chart_type not null,
  tooth text not null,                               -- FDI number, e.g. '16', '55'
  status tooth_status not null,
  surfaces text[] not null default '{}' check (surfaces <@ array['M','O','D','B','L']::text[]),
  note text,
  created_by uuid not null references staff(user_id),
  created_at timestamptz not null default now()
);
create index tooth_records_patient_idx on tooth_records (patient_id, chart, tooth, created_at desc);

-- Treatment plans and billing
create table treatment_plans (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  patient_id uuid not null references patients(id),
  dentist_id uuid not null references staff(user_id),
  title text not null,
  created_at timestamptz not null default now()
);

create table treatment_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references treatment_plans(id) on delete cascade,
  service_id uuid references services(id),
  description text not null,
  tooth text,
  step_no int not null default 1,
  quoted_price numeric(10,2) not null check (quoted_price >= 0),
  status plan_item_status not null default 'proposed',
  completed_at timestamptz
);

create table bills (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid not null references branches(id),
  patient_id uuid not null references patients(id),
  bill_no text not null unique,
  status bill_status not null default 'open',
  created_at timestamptz not null default now()
);

create table bill_lines (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references bills(id) on delete cascade,
  plan_item_id uuid unique references treatment_plan_items(id),  -- one line per completed item
  description text not null,
  qty int not null default 1 check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  is_void boolean not null default false,
  created_by uuid not null references staff(user_id),
  created_at timestamptz not null default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid not null references branches(id),
  patient_id uuid not null references patients(id),
  bill_id uuid references bills(id),
  braces_contract_id uuid,                           -- fk added below
  amount numeric(10,2) not null check (amount > 0),
  method payment_method not null,
  reference_no text,                                 -- GCash/Maya/bank reference
  paid_at timestamptz not null default now(),
  received_by uuid not null references staff(user_id),
  is_void boolean not null default false
);
create index payments_day_idx on payments (branch_id, paid_at);

-- Braces
create table braces_contracts (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  branch_id uuid not null references branches(id),
  patient_id uuid not null references patients(id),
  dentist_id uuid not null references staff(user_id),
  total_fee numeric(10,2) not null check (total_fee > 0),
  down_payment numeric(10,2) not null default 0 check (down_payment >= 0),
  monthly_fee numeric(10,2) not null check (monthly_fee >= 0),
  months int not null check (months between 1 and 60),
  start_date date not null,
  adjustment_day int check (adjustment_day between 1 and 28),
  status contract_status not null default 'active',
  created_at timestamptz not null default now()
);
alter table payments add constraint payments_contract_fk foreign key (braces_contract_id) references braces_contracts(id);

create table braces_adjustments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references braces_contracts(id) on delete cascade,
  due_date date not null,
  status adjustment_status not null default 'scheduled',
  appointment_id uuid references appointments(id),
  payment_id uuid references payments(id),
  note text,
  unique (contract_id, due_date)
);

-- Documents and notifications
create table prescriptions (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references visits(id) on delete cascade,
  dentist_id uuid not null references staff(user_id),
  items jsonb not null,                              -- [{drug, dose, sig, qty}]
  created_at timestamptz not null default now()
);

create table generated_documents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  patient_id uuid not null references patients(id),
  kind document_kind not null,
  storage_path text not null,                        -- private Storage bucket
  source_id uuid,                                    -- bill / prescription id
  created_by uuid not null references staff(user_id),
  created_at timestamptz not null default now()
);

create table notification_settings (
  clinic_id uuid not null references clinics(id),
  channel notify_channel not null,
  event text not null,                               -- booking_received, new_booking, confirmed, declined
  enabled boolean not null default false,
  primary key (clinic_id, channel, event)
);

create table notification_log (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  appointment_id uuid references appointments(id),
  channel notify_channel not null,
  event text not null,
  recipient text not null,
  status text not null,                              -- sent / failed
  created_at timestamptz not null default now()
);

-- Who looked at or changed what
create table audit_log (
  id bigint generated always as identity primary key,
  clinic_id uuid not null,
  actor uuid references auth.users(id),
  action text not null,                              -- view / insert / update / delete / unlock
  table_name text not null,
  row_id uuid,
  patient_id uuid,
  at timestamptz not null default now()
);

-- Open balances (bills minus payments)
create view patient_balances with (security_invoker = true) as
select p.id as patient_id,
       coalesce((select sum(l.qty * l.unit_price - l.discount) from bill_lines l join bills b on b.id = l.bill_id
                 where b.patient_id = p.id and not l.is_void and b.status <> 'void'), 0)
     - coalesce((select sum(pay.amount) from payments pay
                 where pay.patient_id = p.id and pay.bill_id is not null and not pay.is_void), 0) as open_balance
from patients p;

-- Dental Clinic System: roles, Row Level Security and booking functions

-- Helpers (security definer so policies can read staff without recursion)
create or replace function my_staff() returns staff
language sql stable security definer set search_path = public as $$
  select * from staff where user_id = auth.uid() and is_active
$$;

create or replace function is_staff(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = auth.uid() and is_active and clinic_id = p_clinic)
$$;

create or replace function is_dentist(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where user_id = auth.uid() and is_active
                 and clinic_id = p_clinic and role in ('dentist', 'owner'))
$$;

-- Dentist + PIN unlocked within the last 15 minutes
create or replace function clinical_ok(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_dentist(p_clinic) and exists (
    select 1 from clinical_unlocks u where u.user_id = auth.uid() and u.unlocked_until > now())
$$;

create or replace function patient_clinic(p_patient uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select clinic_id from patients where id = p_patient
$$;

-- PIN: set (4–6 digits) and unlock; 5 wrong tries locks for 15 minutes
create or replace function set_clinical_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from staff where user_id = auth.uid() and is_active and role in ('dentist', 'owner')) then
    raise exception 'not_dentist';
  end if;
  if p_pin !~ '^\d{4,6}$' then raise exception 'pin_format'; end if;
  insert into clinical_unlocks (user_id, pin_hash) values (auth.uid(), crypt(p_pin, gen_salt('bf')))
    on conflict (user_id) do update set pin_hash = excluded.pin_hash, unlocked_until = now();
end $$;

create or replace function unlock_clinical(p_pin text) returns timestamptz
language plpgsql security definer set search_path = public, extensions as $$
declare s staff; u clinical_unlocks;
begin
  select * into s from staff where user_id = auth.uid() and is_active;
  if s.user_id is null or s.role not in ('dentist', 'owner') then
    raise exception 'not_allowed';
  end if;
  select * into u from clinical_unlocks where user_id = s.user_id for update;
  if u.pin_hash is null then raise exception 'pin_not_set'; end if;
  if u.locked_until is not null and u.locked_until > now() then raise exception 'locked'; end if;
  if crypt(p_pin, u.pin_hash) <> u.pin_hash then
    update clinical_unlocks
       set failed_attempts = failed_attempts + 1,
           locked_until = case when failed_attempts + 1 >= 5 then now() + interval '15 minutes' end
     where user_id = s.user_id;
    insert into audit_log (clinic_id, actor, action, table_name) values (s.clinic_id, s.user_id, 'unlock_failed', 'clinical_unlocks');
    return null;
  end if;
  update clinical_unlocks set unlocked_until = now() + interval '15 minutes', failed_attempts = 0, locked_until = null
   where user_id = s.user_id;
  insert into audit_log (clinic_id, actor, action, table_name) values (s.clinic_id, s.user_id, 'unlock', 'clinical_unlocks');
  return now() + interval '15 minutes';
end $$;

create or replace function lock_clinical() returns void
language sql security definer set search_path = public as $$
  update clinical_unlocks set unlocked_until = now() where user_id = auth.uid()
$$;

-- Receptionists see THAT a patient has medical alerts, not what they are
create or replace function patient_alert_flags(p_patient uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select case when not is_staff(patient_clinic(p_patient)) then null else
    array_remove(array[
      case when h.allergies is not null and h.allergies <> '' then 'allergy' end,
      case when h.pregnant then 'pregnancy' end,
      case when h.hypertension or h.diabetes or h.heart_condition or h.bleeding_disorder or h.asthma then 'medical' end
    ], null) end
  from medical_histories h where h.patient_id = p_patient
$$;

-- Enable RLS everywhere
do $$ declare t text; begin
  foreach t in array array['clinics','branches','staff','clinical_unlocks','services','working_hours','blocked_times',
    'patients','appointments','appointment_services','medical_histories','visits','clinical_notes','ortho_diagnoses',
    'tooth_records','treatment_plans','treatment_plan_items','bills','bill_lines','payments','braces_contracts',
    'braces_adjustments','prescriptions','generated_documents','notification_settings','notification_log','audit_log']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- Public read: only what the booking page needs
create policy public_read on clinics for select using (true);
create policy public_read on branches for select using (is_active);
create policy public_read on services for select using (is_active and is_bookable_online);
create policy public_read on working_hours for select using (true);

-- Staff: own clinic
create policy staff_all on branches for all to authenticated using (is_dentist(clinic_id)) with check (is_dentist(clinic_id));
create policy staff_read on services for select to authenticated using (is_staff(clinic_id));
create policy dentist_write on services for all to authenticated using (is_dentist(clinic_id)) with check (is_dentist(clinic_id));
create policy staff_read on staff for select to authenticated using (is_staff(clinic_id));
create policy dentist_write on working_hours for all to authenticated
  using (is_dentist((select clinic_id from branches b where b.id = branch_id)))
  with check (is_dentist((select clinic_id from branches b where b.id = branch_id)));
create policy staff_all on blocked_times for all to authenticated
  using (is_staff((select clinic_id from branches b where b.id = branch_id)))
  with check (is_staff((select clinic_id from branches b where b.id = branch_id)));
create policy staff_all on patients for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy staff_all on appointments for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy staff_all on appointment_services for all to authenticated
  using (is_staff((select clinic_id from appointments a where a.id = appointment_id)))
  with check (is_staff((select clinic_id from appointments a where a.id = appointment_id)));
create policy staff_all on bills for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy staff_all on bill_lines for all to authenticated
  using (is_staff((select clinic_id from bills b where b.id = bill_id)))
  with check (is_staff((select clinic_id from bills b where b.id = bill_id)));
create policy staff_all on payments for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy staff_all on braces_contracts for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy staff_all on braces_adjustments for all to authenticated
  using (is_staff((select clinic_id from braces_contracts c where c.id = contract_id)))
  with check (is_staff((select clinic_id from braces_contracts c where c.id = contract_id)));
create policy staff_read on treatment_plans for select to authenticated using (is_staff(clinic_id));
create policy dentist_write on treatment_plans for all to authenticated using (is_dentist(clinic_id)) with check (is_dentist(clinic_id));
create policy staff_read on treatment_plan_items for select to authenticated
  using (is_staff((select clinic_id from treatment_plans t where t.id = plan_id)));
create policy dentist_write on treatment_plan_items for all to authenticated
  using (is_dentist((select clinic_id from treatment_plans t where t.id = plan_id)))
  with check (is_dentist((select clinic_id from treatment_plans t where t.id = plan_id)));
create policy staff_all on generated_documents for all to authenticated using (is_staff(clinic_id)) with check (is_staff(clinic_id));
create policy dentist_all on notification_settings for all to authenticated using (is_dentist(clinic_id)) with check (is_dentist(clinic_id));
create policy staff_read on notification_log for select to authenticated using (is_staff(clinic_id));
create policy staff_insert on notification_log for insert to authenticated with check (is_staff(clinic_id));
create policy dentist_read on audit_log for select to authenticated using (is_dentist(clinic_id));
create policy staff_read on visits for select to authenticated using (is_staff(clinic_id));   -- dates only; notes are separate
create policy dentist_write on visits for all to authenticated using (is_dentist(clinic_id)) with check (is_dentist(clinic_id));

-- Clinical: dentist AND PIN unlocked
create policy clinical on medical_histories for all to authenticated
  using (clinical_ok(patient_clinic(patient_id))) with check (clinical_ok(patient_clinic(patient_id)));
create policy clinical on ortho_diagnoses for all to authenticated
  using (clinical_ok(patient_clinic(patient_id))) with check (clinical_ok(patient_clinic(patient_id)));
create policy clinical on tooth_records for all to authenticated
  using (clinical_ok(patient_clinic(patient_id))) with check (clinical_ok(patient_clinic(patient_id)));
create policy clinical on clinical_notes for all to authenticated
  using (clinical_ok((select clinic_id from visits v where v.id = visit_id)))
  with check (clinical_ok((select clinic_id from visits v where v.id = visit_id)));
create policy clinical on prescriptions for all to authenticated
  using (clinical_ok((select clinic_id from visits v where v.id = visit_id)))
  with check (clinical_ok((select clinic_id from visits v where v.id = visit_id)));

-- Booking: public functions (patients never touch tables directly)

-- How many appointments overlap each time slot of a day (no personal data).
-- A long appointment marks every slot it covers.
create or replace function taken_slots(p_branch uuid, p_day date) returns table (starts_at timestamptz, taken int)
language sql stable security definer set search_path = public as $$
  select g.slot, count(a.id)::int
  from working_hours w
  cross join lateral (
    select ts as slot, ts + make_interval(mins => w.slot_min) as slot_end
    from generate_series((p_day + w.opens) at time zone 'Asia/Manila',
                         ((p_day + w.closes) at time zone 'Asia/Manila') - make_interval(mins => w.slot_min),
                         make_interval(mins => w.slot_min)) ts) g
  join appointments a on a.branch_id = p_branch and a.status not in ('cancelled', 'no_show')
    and a.starts_at < g.slot_end and a.ends_at > g.slot
  where w.branch_id = p_branch and w.dentist_id is null and w.weekday = extract(dow from p_day)
  group by g.slot
$$;

-- Creates a pending booking; returns the reference code and the one-time manage token
create or replace function create_booking(
  p_branch uuid, p_starts_at timestamptz, p_service_ids uuid[],
  p_name text, p_phone text, p_email text, p_birthdate date, p_first_visit boolean,
  p_note text, p_consent boolean, p_consent_version text
) returns table (ref_code text, manage_token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  b branches; w working_hours; dur int; local_start timestamp; ends timestamptz; tok text; code text; phone_n text;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if not p_consent then raise exception 'consent_required'; end if;
  select * into b from branches where id = p_branch and is_active;
  if b.id is null then raise exception 'bad_branch'; end if;
  if p_starts_at < now() + interval '1 hour' or p_starts_at > now() + interval '60 days' then
    raise exception 'outside_window';
  end if;
  phone_n := regexp_replace(p_phone, '\D', '', 'g');
  if phone_n !~ '^(09\d{9}|639\d{9})$' then raise exception 'bad_phone'; end if;
  if p_email is not null and p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_email'; end if;

  select coalesce(sum(duration_min), 60) into dur from services
   where id = any(p_service_ids) and clinic_id = b.clinic_id and is_active and is_bookable_online;
  ends := p_starts_at + make_interval(mins => dur);
  local_start := p_starts_at at time zone 'Asia/Manila';

  -- the whole appointment must fit inside opening hours
  select * into w from working_hours h
   where h.branch_id = p_branch and h.dentist_id is null
     and h.weekday = extract(dow from local_start)
     and local_start >= local_start::date + h.opens
     and local_start + make_interval(mins => dur) <= local_start::date + h.closes
   limit 1;
  if w.id is null then raise exception 'closed'; end if;
  -- and start exactly on a slot
  if mod(extract(epoch from local_start - (local_start::date + w.opens))::numeric, w.slot_min * 60) <> 0 then
    raise exception 'bad_slot'; end if;
  if exists (select 1 from blocked_times t where t.branch_id = p_branch and t.dentist_id is null
             and p_starts_at < t.ends_at and ends > t.starts_at) then raise exception 'closed'; end if;

  -- one booking at a time per branch and day, then check every slot the appointment covers
  perform pg_advisory_xact_lock(hashtext(p_branch::text || local_start::date::text));
  if exists (
    select 1 from generate_series(p_starts_at, ends - interval '1 second', make_interval(mins => w.slot_min)) slot
    where (select count(*) from appointments a
            where a.branch_id = p_branch and a.status not in ('cancelled', 'no_show')
              and a.starts_at < least(slot + make_interval(mins => w.slot_min), ends) and a.ends_at > slot) >= w.capacity
  ) then raise exception 'slot_taken'; end if;

  -- spam limits
  if (select count(*) from appointments a where right(regexp_replace(a.booked_phone, '\D', '', 'g'), 10) = right(phone_n, 10)
      and a.status in ('pending', 'confirmed') and a.starts_at > now()) >= 3 then raise exception 'too_many_bookings'; end if;
  if (select count(*) from appointments a where a.clinic_id = b.clinic_id and a.created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'rate_limited'; end if;

  loop
    code := 'DC-' || (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
                      from generate_series(1, 4));
    exit when not exists (select 1 from appointments where appointments.ref_code = code);
  end loop;
  tok := encode(gen_random_bytes(24), 'hex');

  with ins as (
    insert into appointments (clinic_id, branch_id, ref_code, manage_token_hash, manage_token_expires,
      starts_at, ends_at, booked_name, booked_phone, booked_email, booked_birthdate, is_first_visit,
      patient_note, consent_at, consent_version, source)
    values (b.clinic_id, p_branch, code, encode(digest(tok, 'sha256'), 'hex'), p_starts_at + interval '1 day',
      p_starts_at, ends, trim(p_name), p_phone, nullif(trim(p_email), ''),
      p_birthdate, p_first_visit, nullif(trim(p_note), ''), now(), p_consent_version, 'online')
    returning id)
  insert into appointment_services (appointment_id, service_id)
    select ins.id, s.id from ins, services s where s.id = any(p_service_ids) and s.clinic_id = b.clinic_id;

  return query select code, tok;
end $$;

-- Manage link: view a booking by its token (no login)
create or replace function get_booking_by_token(p_token text)
returns table (ref_code text, status appointment_status, starts_at timestamptz, booked_name text, services text[])
language sql stable security definer set search_path = public, extensions as $$
  select a.ref_code, a.status, a.starts_at, a.booked_name,
         array(select s.name from appointment_services x join services s on s.id = x.service_id where x.appointment_id = a.id)
  from appointments a
  where a.manage_token_hash = encode(digest(p_token, 'sha256'), 'hex') and a.manage_token_expires > now()
$$;

-- Patient cancels (allowed until 24 hours before)
create or replace function cancel_booking_by_token(p_token text, p_reason text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a appointments;
begin
  select * into a from appointments where manage_token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and manage_token_expires > now() for update;
  if a.id is null then raise exception 'not_found'; end if;
  if a.status not in ('pending', 'confirmed') then raise exception 'not_cancellable'; end if;
  if a.starts_at < now() + interval '24 hours' then raise exception 'too_late'; end if;
  update appointments set status = 'cancelled', cancelled_reason = left(coalesce(p_reason, 'Cancelled by patient'), 200)
   where id = a.id;
end $$;
-- Rescheduling by token = cancel + create_booking in one function (Phase 1b)

-- Duplicate check for staff: same phone, similar name or same birthdate
create or replace function possible_duplicates(p_clinic uuid, p_name text, p_phone text, p_birthdate date)
returns table (patient_id uuid, full_name text, phone text, birthdate date, score real)
language sql stable security definer set search_path = public, extensions as $$
  select p.id, p.first_name || ' ' || p.last_name, p.phone, p.birthdate,
         (case when p.phone_normalized = right(regexp_replace(p_phone, '\D', '', 'g'), 10) then 0.6 else 0 end
          + similarity(lower(p.first_name || ' ' || p.last_name), lower(p_name)) * 0.3
          + case when p.birthdate = p_birthdate then 0.3 else 0 end)::real as score
  from patients p
  where is_staff(p_clinic) and p.clinic_id = p_clinic and p.merged_into is null
    and (p.phone_normalized = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
         or similarity(lower(p.first_name || ' ' || p.last_name), lower(p_name)) > 0.4
         or p.birthdate = p_birthdate)
  order by score desc limit 5
$$;

-- Grants: the public only gets the booking functions
revoke all on all tables in schema public from anon;
grant select on clinics, branches, services, working_hours to anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function taken_slots(uuid, date), create_booking(uuid, timestamptz, uuid[], text, text, text, date, boolean, text, boolean, text),
  get_booking_by_token(text), cancel_booking_by_token(text, text) to anon, authenticated;
grant execute on function my_staff(), is_staff(uuid), is_dentist(uuid), clinical_ok(uuid), patient_clinic(uuid),
  set_clinical_pin(text), unlock_clinical(text), lock_clinical(), patient_alert_flags(uuid),
  possible_duplicates(uuid, text, text, date) to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Dental Clinic System: Phase 1 functions (open slots, approvals, walk-ins, staff accounts)

-- Every open start time in a date range for an appointment of p_minutes.
-- The booking page shows exactly what this returns, so the screen and create_booking agree.
create or replace function open_slots(p_branch uuid, p_from date, p_days int, p_minutes int)
returns table (day date, starts_at timestamptz)
language sql stable security definer set search_path = public as $$
  with days as (
    select (p_from + i) as d from generate_series(0, least(greatest(p_days, 1), 31) - 1) i
  ), slots as (
    select days.d, w.slot_min, w.capacity, ts as s, ts + make_interval(mins => greatest(p_minutes, 15)) as e
    from days
    join working_hours w on w.branch_id = p_branch and w.dentist_id is null and w.weekday = extract(dow from days.d)
    cross join lateral generate_series(
      (days.d + w.opens) at time zone 'Asia/Manila',
      ((days.d + w.closes) at time zone 'Asia/Manila') - make_interval(mins => greatest(p_minutes, 15)),
      make_interval(mins => w.slot_min)) ts
  )
  select slots.d, slots.s from slots
  where slots.s >= now() + interval '1 hour' and slots.s <= now() + interval '60 days'
    and not exists (select 1 from blocked_times b where b.branch_id = p_branch and b.dentist_id is null
                    and slots.s < b.ends_at and slots.e > b.starts_at)
    and not exists (
      select 1 from generate_series(slots.s, slots.e - interval '1 second', make_interval(mins => slots.slot_min)) x
      where (select count(*) from appointments a
             where a.branch_id = p_branch and a.status not in ('cancelled', 'no_show')
               and a.starts_at < least(x + make_interval(mins => slots.slot_min), slots.e) and a.ends_at > x) >= slots.capacity)
  order by slots.s
$$;

-- Approve a pending booking and link it to a patient record in one step.
-- p_patient = an existing patient, or null to create one from the typed details.
create or replace function approve_booking(p_appointment uuid, p_patient uuid, p_first text, p_last text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare a appointments; pid uuid := p_patient;
begin
  select * into a from appointments where id = p_appointment for update;
  if a.id is null or not is_staff(a.clinic_id) then raise exception 'not_allowed'; end if;
  if a.status <> 'pending' then raise exception 'not_pending'; end if;
  if pid is not null then
    if not exists (select 1 from patients where id = pid and clinic_id = a.clinic_id) then raise exception 'bad_patient'; end if;
  else
    if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then raise exception 'name_required'; end if;
    insert into patients (clinic_id, branch_id, first_name, last_name, phone, email, birthdate)
    values (a.clinic_id, a.branch_id, trim(p_first), trim(p_last), a.booked_phone, a.booked_email, a.booked_birthdate)
    returning id into pid;
  end if;
  update appointments set status = 'confirmed', patient_id = pid, approved_by = auth.uid(), approved_at = now()
   where id = a.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (a.clinic_id, auth.uid(), 'approve', 'appointments', a.id, pid);
  return pid;
end $$;

-- Walk-in or phone booking added by staff: confirmed straight away.
-- Raises 'slot_busy' if the time is full, unless staff choose to add it anyway (p_force).
create or replace function staff_add_booking(
  p_branch uuid, p_source booking_source, p_starts_at timestamptz, p_service_ids uuid[],
  p_patient uuid, p_first text, p_last text, p_phone text, p_consent boolean, p_consent_version text, p_force boolean
) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  b branches; pid uuid := p_patient; dur int; ends timestamptz; cap int; used int; code text; aid uuid; p patients;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  select * into b from branches where id = p_branch;
  if b.id is null or not is_staff(b.clinic_id) then raise exception 'not_allowed'; end if;
  if p_source not in ('walk_in', 'phone') then raise exception 'bad_source'; end if;
  if not p_consent then raise exception 'consent_required'; end if;
  if p_phone is not null and regexp_replace(p_phone, '\D', '', 'g') !~ '^(09\d{9}|639\d{9})$' then raise exception 'bad_phone'; end if;

  select coalesce(sum(duration_min), 60) into dur from services where id = any(p_service_ids) and clinic_id = b.clinic_id;
  ends := p_starts_at + make_interval(mins => dur);

  perform pg_advisory_xact_lock(hashtext(p_branch::text || (p_starts_at at time zone 'Asia/Manila')::date::text));
  select coalesce(max(capacity), 1) into cap from working_hours
   where branch_id = p_branch and dentist_id is null and weekday = extract(dow from p_starts_at at time zone 'Asia/Manila');
  select count(*) into used from appointments a where a.branch_id = p_branch and a.status not in ('cancelled', 'no_show')
     and a.starts_at < ends and a.ends_at > p_starts_at;
  if used >= cap and not p_force then raise exception 'slot_busy'; end if;

  if pid is null then
    if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then raise exception 'name_required'; end if;
    if p_phone is null then raise exception 'bad_phone'; end if;
    insert into patients (clinic_id, branch_id, first_name, last_name, phone)
      values (b.clinic_id, p_branch, trim(p_first), trim(p_last), p_phone) returning id into pid;
  end if;
  select * into p from patients where id = pid and clinic_id = b.clinic_id;
  if p.id is null then raise exception 'bad_patient'; end if;

  loop
    code := 'DC-' || (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from appointments where ref_code = code);
  end loop;
  insert into appointments (clinic_id, branch_id, patient_id, ref_code, status, source, starts_at, ends_at,
      booked_name, booked_phone, booked_email, booked_birthdate, consent_at, consent_version, approved_by, approved_at)
    values (b.clinic_id, p_branch, pid, code, 'confirmed', p_source, p_starts_at, ends,
      p.first_name || ' ' || p.last_name, p.phone, p.email, p.birthdate, now(), p_consent_version, auth.uid(), now())
    returning id into aid;
  insert into appointment_services select aid, s.id from services s where s.id = any(p_service_ids) and s.clinic_id = b.clinic_id;
  return code;
end $$;

-- A dentist gives an existing Supabase login access to the clinic
create or replace function add_staff_by_email(p_email text, p_name text, p_role staff_role) returns void
language plpgsql security definer set search_path = public as $$
declare me staff; uid uuid;
begin
  select * into me from staff where user_id = auth.uid() and is_active;
  if me.user_id is null or me.role not in ('dentist', 'owner') then raise exception 'not_allowed'; end if;
  if p_role = 'owner' then raise exception 'not_allowed'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name_required'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no_login'; end if;
  if exists (select 1 from staff where user_id = uid) then raise exception 'already_staff'; end if;
  insert into staff (user_id, clinic_id, role, full_name) values (uid, me.clinic_id, p_role, trim(p_name));
end $$;

create or replace function set_staff_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me staff;
begin
  select * into me from staff where user_id = auth.uid() and is_active;
  if me.user_id is null or me.role not in ('dentist', 'owner') or p_user = me.user_id then raise exception 'not_allowed'; end if;
  update staff set is_active = p_active where user_id = p_user and clinic_id = me.clinic_id and role <> 'owner';
end $$;

create or replace function has_clinical_pin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clinical_unlocks where user_id = auth.uid() and pin_hash is not null)
$$;

revoke execute on function open_slots(uuid, date, int, int), approve_booking(uuid, uuid, text, text),
  staff_add_booking(uuid, booking_source, timestamptz, uuid[], uuid, text, text, text, boolean, text, boolean),
  add_staff_by_email(text, text, staff_role), set_staff_active(uuid, boolean), has_clinical_pin() from public, anon;
grant execute on function open_slots(uuid, date, int, int) to anon, authenticated;
grant execute on function approve_booking(uuid, uuid, text, text),
  staff_add_booking(uuid, booking_source, timestamptz, uuid[], uuid, text, text, text, boolean, text, boolean),
  add_staff_by_email(text, text, staff_role), set_staff_active(uuid, boolean), has_clinical_pin() to authenticated;

-- The Happy Curve Dental Clinic
do $$
declare cid uuid; bid uuid;
begin
  insert into clinics (name, slug) values ('The Happy Curve Dental Clinic', 'happy-curve') returning id into cid;
  insert into branches (clinic_id, name, address, phone) values (cid, 'Mendez', 'Unit 1A, CDA Building, 16 J.P. Rizal St., Galicia III, Mendez, Cavite 4121', '0945 839 0927') returning id into bid;
  insert into working_hours (branch_id, weekday, opens, closes, slot_min, capacity) values
    (bid, 0, '11:00', '18:00', 60, 1),
    (bid, 1, '09:00', '18:00', 60, 1),
    (bid, 2, '09:00', '18:00', 60, 1),
    (bid, 3, '09:00', '18:00', 60, 1),
    (bid, 4, '09:00', '18:00', 60, 1),
    (bid, 5, '09:00', '18:00', 60, 1),
    (bid, 6, '09:00', '18:00', 60, 1);
  insert into services (clinic_id, category, name, duration_min, price_from, is_braces, sort_order) values
    (cid, 'Check-up', 'Consultation / Check-up', 60, null, false, 0),
    (cid, 'General Dentistry', 'Oral Prophylaxis (Cleaning)', 60, null, false, 1),
    (cid, 'General Dentistry', 'Restoration (Pasta)', 60, null, false, 2),
    (cid, 'General Dentistry', 'Extraction (Bunot)', 60, null, false, 3),
    (cid, 'Endodontics', 'Root Canal Treatment', 60, null, false, 4),
    (cid, 'Cosmetic Dentistry', 'Teeth Whitening', 60, null, false, 5),
    (cid, 'Cosmetic Dentistry', 'Veneers', 60, null, false, 6),
    (cid, 'Cosmetic Dentistry', 'Crowns', 60, null, false, 7),
    (cid, 'Orthodontics', 'Braces', 60, null, true, 8),
    (cid, 'Oral Surgery', 'Wisdom Tooth Surgery', 60, null, false, 9);
end $$;

commit;
