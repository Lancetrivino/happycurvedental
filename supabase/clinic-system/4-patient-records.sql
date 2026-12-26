-- Step 2: dental chart, medical history and visit notes, behind the dentist's PIN.
-- Run ONCE in the `dental-clinic-system` project, after 3-delete-patient.sql. Safe to run again.
begin;

do $$ begin
  if to_regclass('public.appointments') is null then
    raise exception 'This is not the clinic system database. Open the dental-clinic-system project, then run this again.';
  end if;
  if to_regprocedure('public.delete_patient(uuid)') is null then
    raise exception 'Run 3-delete-patient.sql first.';
  end if;
end $$;

-- ---------- Dental chart: one row per change, so every tooth keeps its history ----------
-- The first design had one status per tooth. Real teeth can have a filling on one side and decay on another.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tooth_records' and column_name = 'status') then
    if exists (select 1 from tooth_records) then raise exception 'The dental chart already has records. Ask for help before running this.'; end if;
    alter table tooth_records drop column status, drop column surfaces;
  end if;
end $$;
alter table tooth_records
  add column if not exists condition text not null default 'present'
    check (condition in ('present', 'to_extract', 'root_fragment', 'impacted', 'unerupted', 'missing_caries', 'missing_other')),
  add column if not exists restoration text check (restoration in ('crown', 'abutment', 'pontic', 'implant', 'denture')),
  add column if not exists marks jsonb not null default '{}',          -- {"O": "decay", "M": "composite"}
  add column if not exists root_canal boolean not null default false,
  add column if not exists bracket boolean not null default false;

-- "Asked, and there are none" is different from "not asked yet"
alter table medical_histories add column if not exists no_allergies boolean not null default false;

-- ---------- PIN ----------
-- Changing the PIN now needs the current one. Returns false if the current PIN is wrong
-- (it doesn't raise an error, so the wrong try is still counted).
drop function if exists set_clinical_pin(text);
create or replace function set_clinical_pin(p_pin text, p_current text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from staff where user_id = auth.uid() and is_active and role in ('dentist', 'owner')) then
    raise exception 'not_allowed'; end if;
  if p_pin is null or p_pin !~ '^\d{4,6}$' then raise exception 'pin_format'; end if;
  if exists (select 1 from clinical_unlocks where user_id = auth.uid() and pin_hash is not null)
     and unlock_clinical(coalesce(p_current, '')) is null then return false; end if;
  insert into clinical_unlocks (user_id, pin_hash) values (auth.uid(), crypt(p_pin, gen_salt('bf')))
    on conflict (user_id) do update set pin_hash = excluded.pin_hash;
  insert into audit_log (clinic_id, actor, action, table_name)
    select clinic_id, user_id, 'pin_changed', 'clinical_unlocks' from staff where user_id = auth.uid();
  return true;
end $$;

-- While the dentist keeps working, stay unlocked. Does nothing once it has locked.
create or replace function keep_clinical() returns timestamptz
language sql security definer set search_path = public as $$
  update clinical_unlocks set unlocked_until = now() + interval '15 minutes'
   where user_id = auth.uid() and unlocked_until > now()
     and exists (select 1 from staff where user_id = auth.uid() and is_active and role in ('dentist', 'owner'))
  returning unlocked_until
$$;

-- Every records function starts here: a dentist of this clinic, with the PIN entered.
create or replace function clinical_guard(p_patient uuid) returns patients
language plpgsql stable security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient;
  if p.id is null or is_dentist(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  if not exists (select 1 from clinical_unlocks where user_id = auth.uid() and pin_hash is not null) then raise exception 'pin_not_set'; end if;
  if clinical_ok(p.clinic_id) is not true then raise exception 'pin_needed'; end if;
  return p;
end $$;

-- ---------- Records ----------

-- Everything for one patient. Raises an error when locked, so a locked record can never look like an empty one.
create or replace function get_clinical(p_patient uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p patients := clinical_guard(p_patient);
begin
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), 'view', 'clinical', p.id, p.id);
  return json_build_object(
    'until', (select unlocked_until from clinical_unlocks where user_id = auth.uid()),
    'history', (select row_to_json(h) from (
        select m.hypertension, m.diabetes, m.heart_condition, m.bleeding_disorder, m.pregnant, m.asthma, m.no_allergies,
               m.allergies, m.medications, m.other_notes, m.updated_at, s.full_name as updated_by
        from medical_histories m left join staff s on s.user_id = m.updated_by where m.patient_id = p.id) h),
    'teeth', (select coalesce(json_agg(t), '[]') from (
        select r.id, r.tooth, r.condition, r.restoration, r.marks, r.root_canal, r.bracket, r.note, r.created_at, s.full_name as by
        from tooth_records r left join staff s on s.user_id = r.created_by where r.patient_id = p.id
        order by r.created_at desc, r.id) t),
    'notes', (select coalesce(json_agg(n), '[]') from (
        select c.id, (v.visited_at at time zone 'Asia/Manila')::date as day, c.subjective, c.objective, c.assessment, c.plan, c.created_at,
               s.full_name as by, (c.created_by = auth.uid() and c.created_at > now() - interval '24 hours') as editable
        from clinical_notes c join visits v on v.id = c.visit_id left join staff s on s.user_id = c.created_by
        where v.patient_id = p.id order by v.visited_at desc, c.created_at desc) n));
end $$;

create or replace function save_medical_history(p_patient uuid, h jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p patients := clinical_guard(p_patient); none boolean := coalesce((h->>'no_allergies')::boolean, false);
begin
  insert into medical_histories as m (patient_id, hypertension, diabetes, heart_condition, bleeding_disorder, pregnant, asthma,
      no_allergies, allergies, medications, other_notes, updated_by, updated_at)
    values (p.id, coalesce((h->>'hypertension')::boolean, false), coalesce((h->>'diabetes')::boolean, false),
      coalesce((h->>'heart_condition')::boolean, false), coalesce((h->>'bleeding_disorder')::boolean, false),
      coalesce((h->>'pregnant')::boolean, false), coalesce((h->>'asthma')::boolean, false), none,
      case when not none then nullif(trim(left(h->>'allergies', 1000)), '') end, nullif(trim(left(h->>'medications', 1000)), ''),
      nullif(trim(left(h->>'other_notes', 2000)), ''), auth.uid(), now())
  on conflict (patient_id) do update set hypertension = excluded.hypertension, diabetes = excluded.diabetes,
    heart_condition = excluded.heart_condition, bleeding_disorder = excluded.bleeding_disorder, pregnant = excluded.pregnant,
    asthma = excluded.asthma, no_allergies = excluded.no_allergies, allergies = excluded.allergies,
    medications = excluded.medications, other_notes = excluded.other_notes, updated_by = excluded.updated_by, updated_at = now();
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), 'update', 'medical_histories', p.id, p.id);
end $$;

-- One or more teeth at once: [{"tooth": "16", "condition": "present", "marks": {"O": "decay"}, ...}]
create or replace function save_teeth(p_patient uuid, p_teeth jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare p patients := clinical_guard(p_patient); t jsonb;
begin
  if jsonb_typeof(p_teeth) is distinct from 'array' or jsonb_array_length(p_teeth) not between 1 and 52 then raise exception 'bad_details'; end if;
  for t in select * from jsonb_array_elements(p_teeth) loop
    if coalesce(t->>'tooth', '') !~ '^([1-4][1-8]|[5-8][1-5])$' then raise exception 'bad_details'; end if;
    if exists (select 1 from jsonb_each_text(coalesce(t->'marks', '{}')) m
               where m.key not in ('M', 'O', 'D', 'B', 'L') or m.value not in ('decay', 'amalgam', 'composite', 'inlay', 'sealant', 'temporary')) then
      raise exception 'bad_details'; end if;
    insert into tooth_records (patient_id, chart, tooth, condition, restoration, marks, root_canal, bracket, note, created_by)
      values (p.id, (case when t->>'tooth' >= '50' then 'child' else 'adult' end)::chart_type, t->>'tooth', coalesce(t->>'condition', 'present'),
        t->>'restoration', coalesce(t->'marks', '{}'), coalesce((t->>'root_canal')::boolean, false), coalesce((t->>'bracket')::boolean, false),
        nullif(trim(left(t->>'note', 500)), ''), auth.uid());
  end loop;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), 'update', 'tooth_records', p.id, p.id);
end $$;

-- p_note null = a new note. A note can be corrected by its author for 24 hours; after that, add a new one.
create or replace function save_visit_note(p_patient uuid, p_note uuid, p_day date, p_subjective text, p_objective text, p_assessment text, p_plan text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  p patients := clinical_guard(p_patient); c clinical_notes; vid uuid; at timestamptz;
  s text := nullif(trim(left(p_subjective, 4000)), ''); o text := nullif(trim(left(p_objective, 4000)), '');
  a text := nullif(trim(left(p_assessment, 4000)), ''); pl text := nullif(trim(left(p_plan, 4000)), '');
begin
  if coalesce(s, o, a, pl) is null then raise exception 'empty_note'; end if;
  if p_day is null or p_day > (now() at time zone 'Asia/Manila')::date then raise exception 'future_day'; end if;
  at := (p_day + time '12:00') at time zone 'Asia/Manila';
  if p_note is null then
    insert into visits (clinic_id, branch_id, dentist_id, patient_id, appointment_id, visited_at)
      values (p.clinic_id, coalesce(p.branch_id, (select id from branches where clinic_id = p.clinic_id order by name limit 1)), auth.uid(), p.id,
        (select id from appointments x where x.patient_id = p.id and x.status not in ('pending', 'cancelled', 'no_show')
          and (x.starts_at at time zone 'Asia/Manila')::date = p_day order by x.starts_at limit 1), at)
      returning id into vid;
    insert into clinical_notes (visit_id, subjective, objective, assessment, plan, created_by) values (vid, s, o, a, pl, auth.uid())
      returning * into c;
  else
    select n.* into c from clinical_notes n join visits v on v.id = n.visit_id where n.id = p_note and v.patient_id = p.id for update of n;
    if c.id is null then raise exception 'not_allowed'; end if;
    if c.created_by <> auth.uid() or c.created_at < now() - interval '24 hours' then raise exception 'note_locked'; end if;
    update clinical_notes set subjective = s, objective = o, assessment = a, plan = pl where id = c.id;
    update visits set visited_at = at where id = c.visit_id;
  end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), case when p_note is null then 'insert' else 'update' end, 'clinical_notes', c.id, p.id);
end $$;

-- ---------- Access ----------
-- Records can only be opened or changed through the functions above.
revoke all on medical_histories, clinical_notes, tooth_records, ortho_diagnoses, prescriptions, clinical_unlocks from authenticated;
revoke insert, update, delete on visits, audit_log from authenticated;
revoke execute on function clinical_guard(uuid), set_clinical_pin(text, text), keep_clinical(), get_clinical(uuid),
  save_medical_history(uuid, jsonb), save_teeth(uuid, jsonb), save_visit_note(uuid, uuid, date, text, text, text, text) from public, anon, authenticated;
grant execute on function set_clinical_pin(text, text), keep_clinical(), get_clinical(uuid), save_medical_history(uuid, jsonb),
  save_teeth(uuid, jsonb), save_visit_note(uuid, uuid, date, text, text, text, text) to authenticated;

commit;
notify pgrst, 'reload schema';
