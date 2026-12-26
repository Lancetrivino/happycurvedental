-- Lets the dentist delete a patient (tests, duplicates, mistakes).
-- Run ONCE in the `dental-clinic-system` project, after 2-website.sql. Safe to run again.
-- Running this file deletes nothing: it only adds the option.
begin;

do $$ begin
  if to_regclass('public.appointments') is null then
    raise exception 'This is not the clinic system database. Open the dental-clinic-system project, then run this again.';
  end if;
end $$;

-- Deletes the patient and their bookings. Dentist only.
-- Refuses when there are treatment or payment records, because the clinic must keep those.
create or replace function delete_patient(p_patient uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient for update;
  if p.id is null then raise exception 'not_found'; end if;
  if is_dentist(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  if exists (select 1 from visits where patient_id = p.id)
     or exists (select 1 from medical_histories where patient_id = p.id)
     or exists (select 1 from ortho_diagnoses where patient_id = p.id)
     or exists (select 1 from tooth_records where patient_id = p.id)
     or exists (select 1 from treatment_plans where patient_id = p.id)
     or exists (select 1 from bills where patient_id = p.id)
     or exists (select 1 from payments where patient_id = p.id)
     or exists (select 1 from braces_contracts where patient_id = p.id)
     or exists (select 1 from generated_documents where patient_id = p.id)
     or exists (select 1 from patients where merged_into = p.id) then
    raise exception 'has_records';
  end if;
  delete from notification_log where appointment_id in (select id from appointments where patient_id = p.id);
  delete from appointments where patient_id = p.id;
  delete from patients where id = p.id;
  -- who deleted a record and when, without the patient's details
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id)
    values (p.clinic_id, auth.uid(), 'delete', 'patients', p.id, p.id);
end $$;

revoke execute on function delete_patient(uuid) from public, anon;
grant execute on function delete_patient(uuid) to authenticated;
-- From now on patients and bookings can only be deleted through the function above
revoke delete on patients, appointments from authenticated;

commit;
notify pgrst, 'reload schema';
