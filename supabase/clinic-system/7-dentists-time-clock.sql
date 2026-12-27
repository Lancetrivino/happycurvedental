-- More than one dentist, and the staff time clock with selfies.
-- Run ONCE in the `dental-clinic-system` project, after 6-payments-braces.sql. Safe to run again. Keeps all records.
begin;

do $$ begin
  if to_regprocedure('public.get_account(uuid)') is null then
    raise exception 'Run 6-payments-braces.sql first, in the dental-clinic-system project.';
  end if;
  -- First run only: two dental chairs, and existing patients go to the clinic's only dentist (if there's exactly one).
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'patients' and column_name = 'dentist_id') then
    alter table patients add column dentist_id uuid references staff(user_id);
    update working_hours set capacity = 2 where dentist_id is null and capacity = 1;
    update patients p set dentist_id = d.id from (select clinic_id, min(user_id::text)::uuid as id from staff
      where role in ('dentist', 'owner') group by clinic_id having count(*) = 1) d where d.clinic_id = p.clinic_id;
    update appointments a set dentist_id = d.id from (select clinic_id, min(user_id::text)::uuid as id from staff
      where role in ('dentist', 'owner') group by clinic_id having count(*) = 1) d where d.clinic_id = a.clinic_id and a.dentist_id is null and a.status <> 'pending';
  end if;
end $$;
create index if not exists patients_dentist_idx on patients (dentist_id);

-- ---------- Inside helpers (nobody can call these directly) ----------

-- The clinic's dentist, when there's exactly one
create or replace function only_dentist(p_clinic uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select min(user_id::text)::uuid from staff where clinic_id = p_clinic and is_active and role in ('dentist', 'owner') having count(*) = 1
$$;

-- How many patients fit at the same time: one per working dentist, and never more than the chairs.
create or replace function room_for(p_branch uuid, p_start timestamptz, p_end timestamptz) returns int
language sql stable security definer set search_path = public as $$
  with b as (select * from branches where id = p_branch),
  d as (select s.user_id, exists (select 1 from blocked_times t where t.branch_id = p_branch and t.dentist_id = s.user_id
                                  and p_start < t.ends_at and p_end > t.starts_at) as off
        from staff s join b on s.clinic_id = b.clinic_id where s.is_active and s.role in ('dentist', 'owner')),
  c as (select coalesce(max(capacity), 1) as n from working_hours
        where branch_id = p_branch and dentist_id is null and weekday = extract(dow from p_start at time zone 'Asia/Manila'))
  select case when not exists (select 1 from d) then 1 else least((select n from c), (select count(*) from d where not off))::int end
$$;

-- Stops double booking. Staff can still go ahead with p_force.
create or replace function check_time(b branches, p_dentist uuid, p_start timestamptz, p_end timestamptz, p_except uuid, p_force boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_dentist is not null and not exists (select 1 from staff where user_id = p_dentist and clinic_id = b.clinic_id and role in ('dentist', 'owner')) then
    raise exception 'bad_dentist'; end if;
  perform pg_advisory_xact_lock(hashtext(b.id::text || (p_start at time zone 'Asia/Manila')::date::text));
  if p_force then return; end if;
  if exists (select 1 from appointments a where a.dentist_id = p_dentist and a.id is distinct from p_except
             and a.status not in ('cancelled', 'no_show') and a.starts_at < p_end and a.ends_at > p_start) then raise exception 'dentist_busy'; end if;
  if exists (select 1 from blocked_times t where t.branch_id = b.id and t.dentist_id = p_dentist
             and p_start < t.ends_at and p_end > t.starts_at) then raise exception 'dentist_off'; end if;
  if (select count(*) from appointments a where a.branch_id = b.id and a.id is distinct from p_except
      and a.status not in ('cancelled', 'no_show') and a.starts_at < p_end and a.ends_at > p_start) >= room_for(b.id, p_start, p_end) then
    raise exception 'slot_busy'; end if;
end $$;

-- ---------- Website: a time stays open while a dentist and a chair are free ----------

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
    select d, (exists (select 1 from blocked_times t where t.branch_id = slots.branch_id and t.dentist_id is null
                      and slots.s < t.ends_at and slots.e > t.starts_at) or room_for(slots.branch_id, slots.s, slots.e) = 0) as shut
    from slots
  )
  select json_build_object(
    'hours', (select coalesce(json_object_agg(weekday, json_build_object('open', left(opens::text, 5), 'close', left(closes::text, 5))), '{}') from h),
    'slot_min', (select coalesce(min(slot_min), 60) from h),
    'closed_days', (select coalesce(json_agg(d order by d), '[]') from (select d from marked group by d having bool_and(shut)) x),
    'prices', (select coalesce(json_object_agg(s.web_slug, s.price_from), '{}') from services s join b on s.clinic_id = b.clinic_id
               where s.is_active and s.web_slug is not null and s.price_from is not null))
$$;

create or replace function website_full_times(p_clinic text, p_day date) returns setof text
language sql stable security definer set search_path = public as $$
  with b as (select (website_branch(p_clinic)).*),
  slots as (
    select b.id as branch, ts as s, ts + make_interval(mins => h.slot_min) as e
    from b join working_hours h on h.branch_id = b.id and h.dentist_id is null and h.weekday = extract(dow from p_day)
    cross join lateral generate_series(
      (p_day + h.opens) at time zone 'Asia/Manila',
      ((p_day + h.closes) at time zone 'Asia/Manila') - make_interval(mins => h.slot_min),
      make_interval(mins => h.slot_min)) ts
  )
  select to_char(s at time zone 'Asia/Manila', 'HH24:MI') from slots
   where exists (select 1 from blocked_times t where t.branch_id = branch and t.dentist_id is null and s < t.ends_at and e > t.starts_at)
      or (select count(*) from appointments a where a.branch_id = branch and a.status not in ('cancelled', 'no_show')
          and a.starts_at < e and a.ends_at > s) >= room_for(branch, s, e)
$$;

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
      and a.starts_at < ends and a.ends_at > starts) >= room_for(b.id, starts, ends) then raise exception 'slot_taken'; end if;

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

drop function if exists staff_add_booking(uuid, booking_source, timestamptz, uuid[], uuid, text, text, text, boolean, text, boolean);
create or replace function staff_add_booking(
  p_branch uuid, p_source booking_source, p_starts_at timestamptz, p_service_ids uuid[],
  p_patient uuid, p_first text, p_last text, p_phone text, p_consent boolean, p_consent_version text, p_force boolean, p_dentist uuid default null
) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  b branches; pid uuid := p_patient; dur int; ends timestamptz; who uuid; code text; aid uuid; p patients;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  select * into b from branches where id = p_branch;
  if b.id is null or not is_staff(b.clinic_id) then raise exception 'not_allowed'; end if;
  if p_source not in ('walk_in', 'phone') then raise exception 'bad_source'; end if;
  if not p_consent then raise exception 'consent_required'; end if;
  if p_phone is not null and regexp_replace(p_phone, '\D', '', 'g') !~ '^(09\d{9}|639\d{9})$' then raise exception 'bad_phone'; end if;

  select coalesce(sum(duration_min), 60) into dur from services where id = any(p_service_ids) and clinic_id = b.clinic_id;
  ends := p_starts_at + make_interval(mins => dur);

  who := coalesce(p_dentist, (select dentist_id from patients where id = p_patient and clinic_id = b.clinic_id), only_dentist(b.clinic_id));
  perform check_time(b, who, p_starts_at, ends, null, p_force);

  if pid is null then
    if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then raise exception 'name_required'; end if;
    if p_phone is null then raise exception 'bad_phone'; end if;
    insert into patients (clinic_id, branch_id, first_name, last_name, phone, dentist_id)
      values (b.clinic_id, p_branch, trim(p_first), trim(p_last), p_phone, who) returning id into pid;
  end if;
  select * into p from patients where id = pid and clinic_id = b.clinic_id;
  if p.id is null then raise exception 'bad_patient'; end if;
  update patients set dentist_id = who where id = p.id and dentist_id is null;

  loop
    code := 'DC-' || (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from appointments where ref_code = code);
  end loop;
  insert into appointments (clinic_id, branch_id, patient_id, ref_code, status, source, starts_at, ends_at,
      booked_name, booked_phone, booked_email, booked_birthdate, consent_at, consent_version, approved_by, approved_at, dentist_id)
    values (b.clinic_id, p_branch, pid, code, 'confirmed', p_source, p_starts_at, ends,
      p.first_name || ' ' || p.last_name, p.phone, p.email, p.birthdate, now(), p_consent_version, auth.uid(), now(), who)
    returning id into aid;
  insert into appointment_services select aid, s.id from services s where s.id = any(p_service_ids) and s.clinic_id = b.clinic_id;
  return code;
end $$;

create or replace function approve_booking(p_appointment uuid, p_patient uuid, p_first text, p_last text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare a appointments; pid uuid := p_patient; who uuid;
begin
  select * into a from appointments where id = p_appointment for update;
  if a.id is null or not is_staff(a.clinic_id) then raise exception 'not_allowed'; end if;
  if a.status <> 'pending' then raise exception 'not_pending'; end if;
  who := coalesce(a.dentist_id, (select dentist_id from patients where id = pid and clinic_id = a.clinic_id), only_dentist(a.clinic_id));
  if pid is not null then
    update patients set hmo = coalesce(hmo, a.hmo), email = coalesce(email, a.booked_email), dentist_id = coalesce(dentist_id, who)
     where id = pid and clinic_id = a.clinic_id;
    if not found then raise exception 'bad_patient'; end if;
  else
    if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then raise exception 'name_required'; end if;
    insert into patients (clinic_id, branch_id, first_name, last_name, phone, email, birthdate, hmo, guardian_name, dentist_id)
    values (a.clinic_id, a.branch_id, trim(p_first), trim(p_last), a.booked_phone, a.booked_email, a.booked_birthdate, a.hmo, a.contact_name, who)
    returning id into pid;
  end if;
  update appointments set status = 'confirmed', patient_id = pid, dentist_id = who, approved_by = auth.uid(), approved_at = now()
   where id = a.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (a.clinic_id, auth.uid(), 'approve', 'appointments', a.id, pid);
  return pid;
end $$;

drop function if exists staff_move_booking(uuid, timestamptz, int, boolean);
create or replace function staff_move_booking(p_appointment uuid, p_starts_at timestamptz, p_minutes int, p_force boolean, p_dentist uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
declare a appointments; ends timestamptz; who uuid; b branches;
begin
  select * into a from appointments where id = p_appointment for update;
  if a.id is null or not is_staff(a.clinic_id) then raise exception 'not_allowed'; end if;
  if a.status not in ('pending', 'confirmed') then raise exception 'not_pending'; end if;
  if p_minutes not between 15 and 480 then raise exception 'bad_details'; end if;
  ends := p_starts_at + make_interval(mins => p_minutes);
  who := coalesce(p_dentist, a.dentist_id);
  select * into b from branches where id = a.branch_id;
  perform check_time(b, who, p_starts_at, ends, a.id, p_force);
  update appointments set starts_at = p_starts_at, ends_at = ends, dentist_id = who where id = a.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (a.clinic_id, auth.uid(), 'move', 'appointments', a.id, a.patient_id);
end $$;

drop function if exists staff_patients(text, int, int);
drop function if exists staff_patients(text, int, int, uuid, boolean);
create or replace function staff_patients(p_search text, p_limit int, p_offset int, p_dentist uuid default null, p_unassigned boolean default false)
returns table (id uuid, first_name text, last_name text, phone text, email text, birthdate date, hmo text, dentist_id uuid,
               last_visit timestamptz, next_visit timestamptz, total bigint)
language sql stable security invoker set search_path = public as $$
  select p.id, p.first_name, p.last_name, p.phone, p.email, p.birthdate, p.hmo, p.dentist_id,
         (select max(a.starts_at) from appointments a where a.patient_id = p.id and a.status = 'completed'),
         (select min(a.starts_at) from appointments a where a.patient_id = p.id and a.status = 'confirmed' and a.starts_at > now()),
         count(*) over ()
  from patients p
  cross join (select lower(trim(coalesce(p_search, ''))) as q, regexp_replace(coalesce(p_search, ''), '\D', '', 'g') as d) s
  where p.merged_into is null and (p_dentist is null or p.dentist_id = p_dentist) and (not p_unassigned or p.dentist_id is null) and (s.q = ''
     or position(s.q in lower(p.first_name || ' ' || p.last_name)) > 0
     or position(s.q in lower(p.last_name || ' ' || p.first_name)) > 0
     or position(s.q in lower(p.last_name || ', ' || p.first_name)) > 0
     or position(s.q in lower(coalesce(p.email, ''))) > 0
     or (length(s.d) >= 4 and position(regexp_replace(s.d, '^(63|0)', '') in p.phone_normalized) > 0))
  order by lower(p.last_name), lower(p.first_name), p.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

create or replace function patient_counts() returns table (dentist_id uuid, patients bigint)
language sql stable security invoker set search_path = public as $$
  select p.dentist_id, count(*) from patients p where p.merged_into is null group by p.dentist_id
$$;

-- Who is free at a time: 'free', 'busy' or 'off'
create or replace function dentist_availability(p_branch uuid, p_start timestamptz, p_minutes int, p_except uuid) returns table (dentist_id uuid, state text)
language sql stable security definer set search_path = public as $$
  select s.user_id, case
    when exists (select 1 from blocked_times t where t.branch_id = b.id and (t.dentist_id = s.user_id or t.dentist_id is null)
                 and p_start < t.ends_at and p_start + make_interval(mins => p_minutes) > t.starts_at) then 'off'
    when exists (select 1 from appointments a where a.dentist_id = s.user_id and a.id is distinct from p_except and a.status not in ('cancelled', 'no_show')
                 and a.starts_at < p_start + make_interval(mins => p_minutes) and a.ends_at > p_start) then 'busy' else 'free' end
  from branches b join staff s on s.clinic_id = b.clinic_id
  where b.id = p_branch and is_staff(b.clinic_id) and s.is_active and s.role in ('dentist', 'owner')
$$;

-- ---------- Time clock ----------

-- Everyone who times in. Staff with a login are added by themselves; others can be added by name.
create table if not exists clock_people (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id),
  staff_id uuid unique references staff(user_id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  is_active boolean not null default true
);
create table if not exists shifts (
  id uuid primary key,                          -- made by the device, so sending twice saves once
  clinic_id uuid not null references clinics(id),
  person_id uuid not null references clock_people(id),
  time_in timestamptz not null default now(),
  time_out timestamptz,
  out_key uuid unique,
  edited_by uuid references staff(user_id),
  edit_reason text,
  is_void boolean not null default false,
  check (time_out > time_in)
);
create index if not exists shifts_time_idx on shifts (clinic_id, time_in);
create table if not exists shift_photos (
  shift_id uuid not null references shifts(id) on delete cascade,
  kind text not null check (kind in ('in', 'out')),
  jpeg bytea not null,
  primary key (shift_id, kind)
);
alter table clock_people enable row level security;
alter table shifts enable row level security;
alter table shift_photos enable row level security;
revoke all on clock_people, shifts, shift_photos from anon, authenticated;

create or replace function sync_clock_person() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into clock_people (clinic_id, staff_id, name, is_active) values (new.clinic_id, new.user_id, left(new.full_name, 80), new.is_active)
    on conflict (staff_id) do update set name = excluded.name, is_active = excluded.is_active;
  return new;
end $$;
drop trigger if exists staff_clock_person on staff;
create trigger staff_clock_person after insert or update of full_name, is_active on staff for each row execute function sync_clock_person();
insert into clock_people (clinic_id, staff_id, name, is_active) select clinic_id, user_id, left(full_name, 80), is_active from staff on conflict (staff_id) do nothing;

-- Who is in right now. No photos here.
create or replace function clock_board() returns table (id uuid, name text, since timestamptz, last_out timestamptz, has_login boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name,
    (select max(s.time_in) from shifts s where s.person_id = p.id and not s.is_void and s.time_out is null and s.time_in > now() - interval '16 hours'),
    (select max(s.time_out) from shifts s where s.person_id = p.id and not s.is_void and (s.time_out at time zone 'Asia/Manila')::date = clinic_today()),
    p.staff_id is not null
  from clock_people p where is_staff(p.clinic_id) and p.is_active order by p.name
$$;

-- Time in or out. The time is always the server's own, never the device's. Returns the saved time.
create or replace function clock(p_key uuid, p_person uuid, p_kind text, p_photo text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare p clock_people; s shifts; img bytea; done timestamptz;
begin
  select * into p from clock_people where id = p_person for update;
  if p.id is null or is_staff(p.clinic_id) is not true or not p.is_active then raise exception 'not_allowed'; end if;
  select case when id = p_key then time_in else time_out end into done from shifts where id = p_key or out_key = p_key;
  if done is not null then return done; end if;   -- the same form sent twice
  begin img := decode(p_photo, 'base64'); exception when others then raise exception 'bad_photo'; end;
  if img is null or octet_length(img) not between 1000 and 300000 or substring(img from 1 for 3) <> '\xffd8ff'::bytea then raise exception 'bad_photo'; end if;
  select * into s from shifts where person_id = p.id and not is_void and time_out is null and time_in > now() - interval '16 hours' order by time_in desc limit 1;
  if p_kind = 'in' then
    if s.id is not null then raise exception 'already_in'; end if;
    insert into shifts (id, clinic_id, person_id) values (p_key, p.clinic_id, p.id) returning * into s;
  elsif p_kind = 'out' then
    if s.id is null then raise exception 'not_in'; end if;
    update shifts set time_out = now(), out_key = p_key where id = s.id returning * into s;
  else raise exception 'bad_details'; end if;
  insert into shift_photos (shift_id, kind, jpeg) values (s.id, p_kind, img);
  delete from shift_photos x using shifts o where o.id = x.shift_id and o.time_in < now() - interval '60 days';
  return case when p_kind = 'in' then s.time_in else s.time_out end;
end $$;

-- Dentist only: one day, with the photos
create or replace function clock_day(p_day date) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', s.id, 'person_id', p.id, 'name', p.name, 'time_in', s.time_in, 'time_out', s.time_out, 'is_void', s.is_void,
      'edited_by', e.full_name, 'edit_reason', s.edit_reason,
      'photo_in', (select replace(encode(jpeg, 'base64'), chr(10), '') from shift_photos where shift_id = s.id and kind = 'in'),
      'photo_out', (select replace(encode(jpeg, 'base64'), chr(10), '') from shift_photos where shift_id = s.id and kind = 'out')) order by s.time_in), '[]')
  from shifts s join clock_people p on p.id = s.person_id left join staff e on e.user_id = s.edited_by
  where is_dentist(s.clinic_id) and (s.time_in at time zone 'Asia/Manila')::date = p_day
$$;

-- Dentist only: total hours per person. `missing` counts shifts with no time out.
create or replace function clock_hours(p_from date, p_to date) returns table (name text, days bigint, minutes bigint, missing bigint)
language sql stable security definer set search_path = public as $$
  select p.name, count(distinct (s.time_in at time zone 'Asia/Manila')::date),
         coalesce(sum(floor(extract(epoch from s.time_out - s.time_in) / 60)), 0)::bigint,
         count(*) filter (where s.time_out is null and s.time_in < now() - interval '16 hours')
  from shifts s join clock_people p on p.id = s.person_id
  where is_dentist(s.clinic_id) and not s.is_void and (s.time_in at time zone 'Asia/Manila')::date between p_from and p_to
  group by p.id, p.name order by p.name
$$;

-- Dentist only: correct a time, add a missed shift (p_shift null), or void one. Always with a reason.
create or replace function fix_shift(p_shift uuid, p_person uuid, p_in timestamptz, p_out timestamptz, p_reason text, p_void boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s shifts; p clock_people; sid uuid := p_shift;
begin
  if sid is null then select * into p from clock_people where id = p_person;
  else select * into s from shifts where id = sid for update; select * into p from clock_people where id = s.person_id; end if;
  if p.id is null or is_dentist(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'need_reason'; end if;
  if not p_void then
    if p_in is null or p_in > now() or p_out > now() then raise exception 'future_time'; end if;
    if p_out <= p_in or p_out > p_in + interval '24 hours' then raise exception 'bad_times'; end if;
  end if;
  if sid is null then
    sid := gen_random_uuid();
    insert into shifts (id, clinic_id, person_id, time_in, time_out, edited_by, edit_reason) values (sid, p.clinic_id, p.id, p_in, p_out, auth.uid(), trim(left(p_reason, 200)));
  elsif p_void then update shifts set is_void = true, edited_by = auth.uid(), edit_reason = trim(left(p_reason, 200)) where id = sid;
  else update shifts set time_in = p_in, time_out = p_out, edited_by = auth.uid(), edit_reason = trim(left(p_reason, 200)) where id = sid; end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id) values (p.clinic_id, auth.uid(), case when p_void then 'void' else 'update' end, 'shifts', sid);
end $$;

-- Dentist only: people without a login (p_id null = add)
create or replace function save_clock_person(p_id uuid, p_name text, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := (select clinic_id from staff where user_id = auth.uid() and is_active and role in ('dentist', 'owner'));
begin
  if c is null then raise exception 'not_allowed'; end if;
  if p_id is null then
    if char_length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'person_name'; end if;
    if exists (select 1 from clock_people where clinic_id = c and lower(name) = lower(trim(p_name)) and staff_id is not null) then raise exception 'person_exists'; end if;
    if exists (select 1 from clock_people where clinic_id = c and lower(name) = lower(trim(p_name))) then
      update clock_people set is_active = true where clinic_id = c and lower(name) = lower(trim(p_name));
    else insert into clock_people (clinic_id, name) values (c, trim(p_name)); end if;
  else update clock_people set is_active = p_active where id = p_id and clinic_id = c and staff_id is null; end if;
end $$;

-- ---------- Access ----------
revoke execute on function only_dentist(uuid), room_for(uuid, timestamptz, timestamptz), check_time(branches, uuid, timestamptz, timestamptz, uuid, boolean),
  sync_clock_person(), staff_add_booking(uuid, booking_source, timestamptz, uuid[], uuid, text, text, text, boolean, text, boolean, uuid),
  approve_booking(uuid, uuid, text, text), staff_move_booking(uuid, timestamptz, int, boolean, uuid), staff_patients(text, int, int, uuid, boolean),
  patient_counts(), dentist_availability(uuid, timestamptz, int, uuid), clock_board(), clock(uuid, uuid, text, text), clock_day(date), clock_hours(date, date),
  fix_shift(uuid, uuid, timestamptz, timestamptz, text, boolean), save_clock_person(uuid, text, boolean) from public, anon, authenticated;
grant execute on function staff_add_booking(uuid, booking_source, timestamptz, uuid[], uuid, text, text, text, boolean, text, boolean, uuid),
  approve_booking(uuid, uuid, text, text), staff_move_booking(uuid, timestamptz, int, boolean, uuid), staff_patients(text, int, int, uuid, boolean),
  patient_counts(), dentist_availability(uuid, timestamptz, int, uuid), clock_board(), clock(uuid, uuid, text, text), clock_day(date), clock_hours(date, date),
  fix_shift(uuid, uuid, timestamptz, timestamptz, text, boolean), save_clock_person(uuid, text, boolean) to authenticated;

commit;
notify pgrst, 'reload schema';
