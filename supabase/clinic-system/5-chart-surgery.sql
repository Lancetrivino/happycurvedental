-- Dental chart: adds a Surgery part (for extraction, extracted) and extra teeth (supernumerary).
-- Run ONCE in the `dental-clinic-system` project, after 4-patient-records.sql. Safe to run again. Keeps all records.
begin;

do $$ begin
  if to_regprocedure('public.save_teeth(uuid,jsonb)') is null then
    raise exception 'Run 4-patient-records.sql first, in the dental-clinic-system project.';
  end if;
end $$;

-- Surgery is separate from the condition, so an impacted tooth can also be marked for extraction.
alter table tooth_records add column if not exists surgery text check (surgery in ('to_extract', 'extracted_caries', 'extracted_other'));
update tooth_records set surgery = 'to_extract', condition = 'present' where condition = 'to_extract';
alter table tooth_records drop constraint if exists tooth_records_condition_check;
alter table tooth_records add constraint tooth_records_condition_check
  check (condition in ('present', 'root_fragment', 'impacted', 'unerupted', 'supernumerary', 'missing_caries', 'missing_other'));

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
        select r.id, r.tooth, r.condition, r.surgery, r.restoration, r.marks, r.root_canal, r.bracket, r.note, r.created_at, s.full_name as by
        from tooth_records r left join staff s on s.user_id = r.created_by where r.patient_id = p.id
        order by r.created_at desc, r.id) t),
    'notes', (select coalesce(json_agg(n), '[]') from (
        select c.id, (v.visited_at at time zone 'Asia/Manila')::date as day, c.subjective, c.objective, c.assessment, c.plan, c.created_at,
               s.full_name as by, (c.created_by = auth.uid() and c.created_at > now() - interval '24 hours') as editable
        from clinical_notes c join visits v on v.id = c.visit_id left join staff s on s.user_id = c.created_by
        where v.patient_id = p.id order by v.visited_at desc, c.created_at desc) n));
end $$;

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
    insert into tooth_records (patient_id, chart, tooth, condition, surgery, restoration, marks, root_canal, bracket, note, created_by)
      values (p.id, (case when t->>'tooth' >= '50' then 'child' else 'adult' end)::chart_type, t->>'tooth', coalesce(t->>'condition', 'present'),
        t->>'surgery', t->>'restoration', coalesce(t->'marks', '{}'), coalesce((t->>'root_canal')::boolean, false), coalesce((t->>'bracket')::boolean, false),
        nullif(trim(left(t->>'note', 500)), ''), auth.uid());
  end loop;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), 'update', 'tooth_records', p.id, p.id);
end $$;

commit;
notify pgrst, 'reload schema';
