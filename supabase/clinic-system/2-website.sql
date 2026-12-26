-- Connects the Happy Curve website to the clinic system database.
-- Run ONCE in the `dental-clinic-system` project, after 1-setup.sql:
-- SQL Editor -> New query -> paste everything -> Run.
-- Safe to run again: it doesn't delete or reset any data.
begin;

do $$ begin
  if to_regclass('public.appointments') is null then
    raise exception 'This is not the clinic system database. Open the dental-clinic-system project, then run this again.';
  end if;
end $$;

-- What the website's booking form also asks for
alter table appointments add column if not exists hmo text check (char_length(hmo) <= 80);
alter table appointments add column if not exists contact_name text check (char_length(contact_name) <= 120);  -- who booked, when it isn't the patient
alter table appointments add column if not exists relationship text check (char_length(relationship) <= 60);

-- Links each service to its page on the website (the slug in src/data/services.js)
alter table services add column if not exists web_slug text;
update services s set web_slug = v.slug
  from (values
    ('Consultation / Check-up', 'consultation'),
    ('Oral Prophylaxis (Cleaning)', 'oral-prophylaxis'),
    ('Restoration (Pasta)', 'restoration'),
    ('Extraction (Bunot)', 'extraction'),
    ('Root Canal Treatment', 'root-canal-treatment'),
    ('Teeth Whitening', 'tooth-whitening'),
    ('Veneers', 'veneers'),
    ('Crowns', 'crowns'),
    ('Braces', 'braces'),
    ('Wisdom Tooth Surgery', 'wisdom-tooth-surgery')
  ) v(name, slug)
 where s.name = v.name and s.web_slug is null;
create unique index if not exists services_web_slug_idx on services (clinic_id, web_slug);

-- ---------- Public: the only three things the website can call ----------

create or replace function website_branch(p_clinic text) returns branches
language sql stable security definer set search_path = public as $$
  select b.* from branches b join clinics c on c.id = b.clinic_id
   where c.slug = p_clinic and b.is_active order by b.name limit 1
$$;

-- Opening hours, fully closed days and starting prices. No personal data.
create or replace function website_info(p_clinic text) returns json
language sql stable security definer set search_path = public as $$
  with b as (select (website_branch(p_clinic)).*),
  h as (select w.* from working_hours w join b on w.branch_id = b.id where w.dentist_id is null),
  days as (select (now() at time zone 'Asia/Manila')::date + i as d from generate_series(1, 60) i),
  slots as (
    select days.d, h.branch_id, ts as s, ts + make_interval(mins => h.slot_min) as e
    from days join h on h.weekday = extract(dow from days.d)
    cross join lateral generate_series(
      (days.d + h.opens) at time zone 'Asia/Manila',
      ((days.d + h.closes) at time zone 'Asia/Manila') - make_interval(mins => h.slot_min),
      make_interval(mins => h.slot_min)) ts
  ),
  marked as (
    select d, exists (select 1 from blocked_times t where t.branch_id = slots.branch_id and t.dentist_id is null
                      and slots.s < t.ends_at and slots.e > t.starts_at) as shut
    from slots
  )
  select json_build_object(
    'hours', (select coalesce(json_object_agg(weekday, json_build_object('open', left(opens::text, 5), 'close', left(closes::text, 5))), '{}') from h),
    'slot_min', (select coalesce(min(slot_min), 60) from h),
    'closed_days', (select coalesce(json_agg(d order by d), '[]') from (select d from marked group by d having bool_and(shut)) x),
    'prices', (select coalesce(json_object_agg(s.web_slug, s.price_from), '{}') from services s join b on s.clinic_id = b.clinic_id
               where s.is_active and s.web_slug is not null and s.price_from is not null))
$$;

-- Times on a day that can't be booked (full, or closed for those hours)
create or replace function website_full_times(p_clinic text, p_day date) returns setof text
language sql stable security definer set search_path = public as $$
  with b as (select (website_branch(p_clinic)).*),
  slots as (
    select h.capacity, b.id as branch, ts as s, ts + make_interval(mins => h.slot_min) as e
    from b join working_hours h on h.branch_id = b.id and h.dentist_id is null and h.weekday = extract(dow from p_day)
    cross join lateral generate_series(
      (p_day + h.opens) at time zone 'Asia/Manila',
      ((p_day + h.closes) at time zone 'Asia/Manila') - make_interval(mins => h.slot_min),
      make_interval(mins => h.slot_min)) ts
  )
  select to_char(s at time zone 'Asia/Manila', 'HH24:MI') from slots
   where exists (select 1 from blocked_times t where t.branch_id = branch and t.dentist_id is null and s < t.ends_at and e > t.starts_at)
      or (select count(*) from appointments a where a.branch_id = branch and a.status not in ('cancelled', 'no_show')
          and a.starts_at < e and a.ends_at > s) >= capacity
$$;

-- A booking from the website: always pending, and always holds one time slot
-- (staff can make it longer when they approve it).
create or replace function website_booking(
  p_clinic text, p_day date, p_time time, p_services text[], p_name text, p_phone text, p_email text,
  p_first_visit boolean, p_hmo text, p_contact_name text, p_relationship text, p_note text, p_consent boolean, p_consent_version text
) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  b branches; w working_hours; starts timestamptz; ends timestamptz; code text; aid uuid; phone_n text;
  today date := (now() at time zone 'Asia/Manila')::date;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if p_consent is not true then raise exception 'consent_required'; end if;
  b := website_branch(p_clinic);
  if b.id is null then raise exception 'bad_branch'; end if;
  if p_day is null or p_time is null or p_day <= today or p_day > today + 60 then raise exception 'closed'; end if;
  phone_n := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if phone_n !~ '^(09\d{9}|639\d{9})$' or coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 200
     or char_length(trim(coalesce(p_name, ''))) not between 2 and 120 or char_length(p_note) > 500 then raise exception 'bad_details'; end if;
  if (select count(*) from services s where s.clinic_id = b.clinic_id and s.is_active and s.web_slug = any(p_services)) = 0 then
    raise exception 'bad_details'; end if;

  select * into w from working_hours h where h.branch_id = b.id and h.dentist_id is null and h.weekday = extract(dow from p_day);
  if w.id is null or p_time < w.opens or p_time + make_interval(mins => w.slot_min) > w.closes
     or mod(extract(epoch from p_time - w.opens)::int, w.slot_min * 60) <> 0 then raise exception 'closed'; end if;
  starts := (p_day + p_time) at time zone 'Asia/Manila';
  ends := starts + make_interval(mins => w.slot_min);
  if exists (select 1 from blocked_times t where t.branch_id = b.id and t.dentist_id is null
             and starts < t.ends_at and ends > t.starts_at) then raise exception 'closed'; end if;

  -- one booking at a time per day, so two patients can't take the same slot
  perform pg_advisory_xact_lock(hashtext(b.id::text || p_day::text));
  if (select count(*) from appointments a where a.branch_id = b.id and a.status not in ('cancelled', 'no_show')
      and a.starts_at < ends and a.ends_at > starts) >= w.capacity then raise exception 'slot_taken'; end if;

  -- spam limits
  if (select count(*) from appointments a where right(regexp_replace(a.booked_phone, '\D', '', 'g'), 10) = right(phone_n, 10)
      and a.status in ('pending', 'confirmed') and a.starts_at > now()) >= 3 then raise exception 'too_many_bookings'; end if;
  if (select count(*) from appointments a where a.clinic_id = b.clinic_id and a.source = 'online'
      and a.created_at > now() - interval '10 minutes') >= 20 then raise exception 'rate_limited'; end if;

  loop
    code := 'DC-' || (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from appointments where ref_code = code);
  end loop;
  insert into appointments (clinic_id, branch_id, ref_code, starts_at, ends_at, booked_name, booked_phone, booked_email,
      is_first_visit, hmo, contact_name, relationship, patient_note, consent_at, consent_version)
    values (b.clinic_id, b.id, code, starts, ends, trim(p_name), phone_n, trim(p_email), p_first_visit, nullif(trim(p_hmo), ''),
      nullif(trim(p_contact_name), ''), nullif(trim(p_relationship), ''), nullif(trim(p_note), ''), now(), p_consent_version)
    returning id into aid;
  insert into appointment_services select aid, s.id from services s
    where s.clinic_id = b.clinic_id and s.is_active and s.web_slug = any(p_services);
end $$;

-- ---------- Staff ----------

-- Same as before, and it also copies the HMO, email and contact person to the patient record.
create or replace function approve_booking(p_appointment uuid, p_patient uuid, p_first text, p_last text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare a appointments; pid uuid := p_patient;
begin
  select * into a from appointments where id = p_appointment for update;
  if a.id is null or not is_staff(a.clinic_id) then raise exception 'not_allowed'; end if;
  if a.status <> 'pending' then raise exception 'not_pending'; end if;
  if pid is not null then
    update patients set hmo = coalesce(hmo, a.hmo), email = coalesce(email, a.booked_email)
     where id = pid and clinic_id = a.clinic_id;
    if not found then raise exception 'bad_patient'; end if;
  else
    if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then raise exception 'name_required'; end if;
    insert into patients (clinic_id, branch_id, first_name, last_name, phone, email, birthdate, hmo, guardian_name)
    values (a.clinic_id, a.branch_id, trim(p_first), trim(p_last), a.booked_phone, a.booked_email, a.booked_birthdate, a.hmo, a.contact_name)
    returning id into pid;
  end if;
  update appointments set status = 'confirmed', patient_id = pid, approved_by = auth.uid(), approved_at = now()
   where id = a.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (a.clinic_id, auth.uid(), 'approve', 'appointments', a.id, pid);
  return pid;
end $$;

-- Move an appointment or change its length. Raises 'slot_busy' if the time is full, unless p_force.
create or replace function staff_move_booking(p_appointment uuid, p_starts_at timestamptz, p_minutes int, p_force boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare a appointments; ends timestamptz; cap int; used int;
begin
  select * into a from appointments where id = p_appointment for update;
  if a.id is null or not is_staff(a.clinic_id) then raise exception 'not_allowed'; end if;
  if a.status not in ('pending', 'confirmed') then raise exception 'not_pending'; end if;
  if p_minutes not between 15 and 480 then raise exception 'bad_details'; end if;
  ends := p_starts_at + make_interval(mins => p_minutes);
  perform pg_advisory_xact_lock(hashtext(a.branch_id::text || (p_starts_at at time zone 'Asia/Manila')::date::text));
  select coalesce(max(capacity), 1) into cap from working_hours
   where branch_id = a.branch_id and dentist_id is null and weekday = extract(dow from p_starts_at at time zone 'Asia/Manila');
  select count(*) into used from appointments x where x.branch_id = a.branch_id and x.id <> a.id
     and x.status not in ('cancelled', 'no_show') and x.starts_at < ends and x.ends_at > p_starts_at;
  if used >= cap and not p_force then raise exception 'slot_busy'; end if;
  update appointments set starts_at = p_starts_at, ends_at = ends where id = a.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (a.clinic_id, auth.uid(), 'move', 'appointments', a.id, a.patient_id);
end $$;

-- Patient list with last and next visit. Runs with the caller's own access (RLS), so only staff get rows.
create or replace function staff_patients(p_search text, p_limit int, p_offset int)
returns table (id uuid, first_name text, last_name text, phone text, email text, birthdate date, hmo text,
               last_visit timestamptz, next_visit timestamptz, total bigint)
language sql stable security invoker set search_path = public as $$
  select p.id, p.first_name, p.last_name, p.phone, p.email, p.birthdate, p.hmo,
         (select max(a.starts_at) from appointments a where a.patient_id = p.id and a.status = 'completed'),
         (select min(a.starts_at) from appointments a where a.patient_id = p.id and a.status = 'confirmed' and a.starts_at > now()),
         count(*) over ()
  from patients p
  cross join (select lower(trim(coalesce(p_search, ''))) as q, regexp_replace(coalesce(p_search, ''), '\D', '', 'g') as d) s
  where p.merged_into is null and (s.q = ''
     or position(s.q in lower(p.first_name || ' ' || p.last_name)) > 0
     or position(s.q in lower(p.last_name || ' ' || p.first_name)) > 0
     or position(s.q in lower(p.last_name || ', ' || p.first_name)) > 0
     or position(s.q in lower(coalesce(p.email, ''))) > 0
     or (length(s.d) >= 4 and position(regexp_replace(s.d, '^(63|0)', '') in p.phone_normalized) > 0))
  order by lower(p.last_name), lower(p.first_name), p.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- ---------- Access ----------
-- The public can only call the three website functions: no tables, and none of the older booking functions.
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function website_info(text), website_full_times(text, date),
  website_booking(text, date, time, text[], text, text, text, boolean, text, text, text, text, boolean, text) to anon, authenticated;
revoke execute on function website_branch(text) from authenticated;
grant execute on function approve_booking(uuid, uuid, text, text), staff_move_booking(uuid, timestamptz, int, boolean),
  staff_patients(text, int, int) to authenticated;

commit;
notify pgrst, 'reload schema';
