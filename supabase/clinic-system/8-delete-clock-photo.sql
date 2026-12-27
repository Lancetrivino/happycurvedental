-- Time clock: a dentist can delete one selfie. The shift and its hours stay.
-- Run ONCE in the `dental-clinic-system` project, after 7-dentists-time-clock.sql. Safe to run again. Deletes nothing by itself.
begin;

do $$ begin
  if to_regprocedure('public.clock_day(date)') is null then
    raise exception 'Run 7-dentists-time-clock.sql first, in the dental-clinic-system project.';
  end if;
end $$;

-- Dentist only. Writes who deleted it in the audit log. Deleting a photo that's already gone does nothing.
create or replace function delete_shift_photo(p_shift uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := (select clinic_id from shifts where id = p_shift);
begin
  if c is null or is_dentist(c) is not true then raise exception 'not_allowed'; end if;
  delete from shift_photos where shift_id = p_shift and kind = p_kind;
  if found then
    insert into audit_log (clinic_id, actor, action, table_name, row_id) values (c, auth.uid(), 'delete', 'shift_photos', p_shift);
  end if;
end $$;

revoke execute on function delete_shift_photo(uuid, text) from public, anon, authenticated;
grant execute on function delete_shift_photo(uuid, text) to authenticated;

commit;
notify pgrst, 'reload schema';
