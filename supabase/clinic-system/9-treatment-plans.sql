-- Treatment plans, estimates and costs.
-- Run ONCE in the `dental-clinic-system` project, after 8-delete-clock-photo.sql. Safe to run again. Keeps all records.
--
-- Who sees what (the database enforces this, not only the screen):
-- - All staff: each plan's name, dentist, date, progress and prices (totals), and the patient's balance.
-- - The dentist, with the PIN entered: tooth numbers and the treatments, and every change.

-- "Cancelled" as a treatment status (must be on its own, before the rest)
alter type plan_item_status add value if not exists 'cancelled';

begin;

do $$ begin
  if to_regprocedure('public.delete_shift_photo(uuid,text)') is null then
    raise exception 'Run 8-delete-clock-photo.sql first, in the dental-clinic-system project.';
  end if;
end $$;

-- client_key: made once per form on the device, so sending the same form twice saves it once
alter table treatment_plans
  add column if not exists plan_date date,
  add column if not exists client_key uuid unique,
  add column if not exists created_by uuid references staff(user_id);
update treatment_plans set plan_date = (created_at at time zone 'Asia/Manila')::date where plan_date is null;
alter table treatment_plans alter column plan_date set default ((now() at time zone 'Asia/Manila')::date), alter column plan_date set not null;

alter table treatment_plan_items
  add column if not exists client_key uuid unique,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists created_by uuid references staff(user_id),
  add column if not exists completed_by uuid references staff(user_id),
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references staff(user_id),
  add column if not exists cancel_reason text check (char_length(cancel_reason) <= 200);
-- Same tooth numbers as the dental chart (FDI). Existing rows aren't checked.
alter table treatment_plan_items drop constraint if exists treatment_plan_items_tooth_check;
alter table treatment_plan_items add constraint treatment_plan_items_tooth_check
  check (tooth is null or tooth ~ '^([1-4][1-8]|[5-8][1-5])$') not valid;
create index if not exists treatment_plans_patient_idx on treatment_plans (patient_id);
create index if not exists treatment_plan_items_plan_idx on treatment_plan_items (plan_id);

-- ---------- No direct access: plans are only read and changed through the functions below ----------
-- (1-setup.sql let all staff read every column, including tooth numbers.)
drop policy if exists staff_read on treatment_plans;
drop policy if exists dentist_write on treatment_plans;
drop policy if exists staff_read on treatment_plan_items;
drop policy if exists dentist_write on treatment_plan_items;
alter table treatment_plans enable row level security;
alter table treatment_plan_items enable row level security;
revoke all on treatment_plans, treatment_plan_items from public, anon, authenticated;

-- ---------- Inside helpers (nobody can call these directly) ----------

-- Title, dentist and date of a plan. Raises an error when something is wrong.
create or replace function plan_header_check(p_clinic uuid, p_title text, p_dentist uuid, p_day date) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 120 then raise exception 'need_title'; end if;
  if p_dentist is null or not exists (select 1 from staff where user_id = p_dentist and clinic_id = p_clinic and role in ('dentist', 'owner')) then
    raise exception 'bad_dentist'; end if;
  if p_day is null or p_day > clinic_today() then raise exception 'future_day'; end if;
end $$;

-- One treatment: returns its description (the service name if none was typed).
create or replace function check_plan_item(p_clinic uuid, p_service uuid, p_description text, p_tooth text, p_price numeric) returns text
language plpgsql stable security definer set search_path = public as $$
declare d text := nullif(trim(left(p_description, 200)), ''); s text;
begin
  if p_service is not null then
    select name into s from services where id = p_service and clinic_id = p_clinic;
    if s is null then raise exception 'bad_details'; end if;
    d := coalesce(d, s);
  end if;
  if d is null then raise exception 'need_description'; end if;
  if p_tooth is not null and p_tooth !~ '^([1-4][1-8]|[5-8][1-5])$' then raise exception 'bad_tooth'; end if;
  if p_price is null or p_price < 0 or p_price <> round(p_price, 2) or p_price > 9999999 then raise exception 'bad_amount'; end if;
  return d;
end $$;

-- A dentist with the PIN, for this treatment's patient. Locks the patient (like the money functions)
-- and then the treatment, so a double tap or two devices change it one at a time.
create or replace function plan_item_guard(p_item uuid) returns treatment_plan_items
language plpgsql security definer set search_path = public as $$
declare pat uuid; i treatment_plan_items;
begin
  select t.patient_id into pat from treatment_plan_items x join treatment_plans t on t.id = x.plan_id where x.id = p_item;
  if pat is null then raise exception 'not_allowed'; end if;
  perform clinical_guard(pat);
  perform money_guard(pat);
  select * into i from treatment_plan_items where id = p_item for update;
  return i;
end $$;

-- ---------- All staff ----------

-- What's left to pay: open treatment fees plus braces.
create or replace function patient_balance(p_patient uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient;
  if p.id is null or is_staff(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  return coalesce((select sum(bill_left(b.id)) from bills b where b.patient_id = p.id and b.status <> 'void'), 0)
       + coalesce((select sum(contract_left(c.id)) from braces_contracts c where c.patient_id = p.id), 0);
end $$;

-- Plan name, dentist, date, progress and prices. No tooth numbers and no treatments.
create or replace function plan_summaries(p_patient uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient;
  if p.id is null or is_staff(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  return (select coalesce(json_agg(x order by x.plan_date desc, x.created_at desc), '[]') from (
    select t.id, t.title, t.dentist_id, s.full_name as dentist, t.plan_date, t.created_at,
      count(i.id) filter (where i.status::text <> 'cancelled') as items,
      count(i.id) filter (where i.status::text = 'completed') as done,
      coalesce(sum(i.quoted_price) filter (where i.status::text <> 'cancelled'), 0) as total,
      coalesce(sum(i.quoted_price) filter (where i.status::text = 'completed'), 0) as done_total
    from treatment_plans t left join staff s on s.user_id = t.dentist_id left join treatment_plan_items i on i.plan_id = t.id
    where t.patient_id = p.id group by t.id, s.full_name) x);
end $$;

-- The printed estimate. With the PIN it lists every treatment; without it, only the plan name and the total.
create or replace function plan_estimate(p_plan uuid) returns json
language plpgsql security definer set search_path = public as $$
declare t treatment_plans; p patients; b branches; with_pin boolean;
begin
  select * into t from treatment_plans where id = p_plan;
  if t.id is null or is_staff(t.clinic_id) is not true then raise exception 'not_allowed'; end if;
  select * into p from patients where id = t.patient_id;
  select * into b from branches where id = coalesce(p.branch_id, (select id from branches where clinic_id = t.clinic_id order by name limit 1));
  with_pin := clinical_ok(t.clinic_id) is true;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (t.clinic_id, auth.uid(), 'print', 'treatment_plans', t.id, p.id);
  return json_build_object(
    'clinic', (select name from clinics where id = t.clinic_id), 'address', b.address, 'phone', b.phone,
    'patient', p.first_name || ' ' || p.last_name, 'title', t.title, 'day', t.plan_date,
    'dentist', (select full_name from staff where user_id = t.dentist_id), 'detailed', with_pin,
    'count', (select count(*) from treatment_plan_items where plan_id = t.id and status::text <> 'cancelled'),
    'total', (select coalesce(sum(quoted_price), 0) from treatment_plan_items where plan_id = t.id and status::text <> 'cancelled'),
    'items', case when with_pin then (select coalesce(json_agg(json_build_object('description', description, 'tooth', tooth, 'price', quoted_price,
        'done', status::text = 'completed') order by step_no, created_at), '[]')
      from treatment_plan_items where plan_id = t.id and status::text <> 'cancelled') end);
end $$;

-- ---------- Dentist, with the PIN entered ----------

-- Every plan with its treatments. Opening them is written to the audit log.
create or replace function get_plans(p_patient uuid) returns json
language plpgsql security definer set search_path = public as $$
declare p patients := clinical_guard(p_patient);
begin
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'view', 'treatment_plans', p.id, p.id);
  return (select coalesce(json_agg(x order by x.plan_date desc, x.created_at desc), '[]') from (
    select t.id, t.title, t.dentist_id, s.full_name as dentist, t.plan_date, t.created_at,
      (select coalesce(json_agg(json_build_object('id', i.id, 'service_id', i.service_id, 'description', i.description, 'tooth', i.tooth,
          'price', i.quoted_price, 'status', i.status, 'completed_at', i.completed_at, 'completed_by', c.full_name,
          'cancelled_at', i.cancelled_at, 'cancel_reason', i.cancel_reason, 'cancelled_by', k.full_name,
          -- undo: only on the day it was marked done, and only while nothing has been paid on its fee
          'can_undo', i.status::text = 'completed' and i.completed_at is not null and (i.completed_at at time zone 'Asia/Manila')::date = clinic_today()
            and not exists (select 1 from bill_lines l join payments y on y.bill_id = l.bill_id where l.plan_item_id = i.id and not y.is_void))
        order by i.step_no, i.created_at), '[]')
       from treatment_plan_items i left join staff c on c.user_id = i.completed_by left join staff k on k.user_id = i.cancelled_by
       where i.plan_id = t.id) as items
    from treatment_plans t left join staff s on s.user_id = t.dentist_id where t.patient_id = p.id) x);
end $$;

-- A new plan with its first treatments: [{"key": uuid, "service": uuid, "description": "...", "tooth": "16", "price": 1500}]
create or replace function create_plan(p_patient uuid, p_key uuid, p_title text, p_dentist uuid, p_day date, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare p patients := clinical_guard(p_patient); pid uuid; t jsonb; n int := 0; d text; tooth text; svc uuid; price numeric;
begin
  perform pg_advisory_xact_lock(hashtext(p_key::text));
  select id into pid from treatment_plans where client_key = p_key;
  if pid is not null then return pid; end if;   -- the same form sent twice
  perform plan_header_check(p.clinic_id, p_title, p_dentist, p_day);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'need_items'; end if;
  insert into treatment_plans (clinic_id, patient_id, dentist_id, title, plan_date, client_key, created_by)
    values (p.clinic_id, p.id, p_dentist, trim(left(p_title, 120)), p_day, p_key, auth.uid()) returning id into pid;
  for t in select * from jsonb_array_elements(p_items) loop
    n := n + 1;
    tooth := nullif(trim(t->>'tooth'), '');
    svc := nullif(t->>'service', '')::uuid;
    price := (t->>'price')::numeric;
    d := check_plan_item(p.clinic_id, svc, t->>'description', tooth, price);
    insert into treatment_plan_items (plan_id, service_id, description, tooth, step_no, quoted_price, client_key, created_by)
      values (pid, svc, d, tooth, n, price, nullif(t->>'key', '')::uuid, auth.uid());
  end loop;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'treatment_plans', pid, p.id);
  return pid;
end $$;

-- Change a plan's name, dentist or date.
create or replace function edit_plan(p_plan uuid, p_title text, p_dentist uuid, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare t treatment_plans; p patients;
begin
  select * into t from treatment_plans where id = p_plan for update;
  if t.id is null then raise exception 'not_allowed'; end if;
  p := clinical_guard(t.patient_id);
  perform plan_header_check(p.clinic_id, p_title, p_dentist, p_day);
  update treatment_plans set title = trim(left(p_title, 120)), dentist_id = p_dentist, plan_date = p_day where id = t.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'update', 'treatment_plans', t.id, p.id);
end $$;

-- Add one treatment to a plan.
create or replace function add_plan_item(p_plan uuid, p_key uuid, p_service uuid, p_description text, p_tooth text, p_price numeric) returns void
language plpgsql security definer set search_path = public as $$
declare t treatment_plans; p patients; d text; tooth text := nullif(trim(p_tooth), ''); iid uuid;
begin
  perform pg_advisory_xact_lock(hashtext(p_key::text));
  if exists (select 1 from treatment_plan_items where client_key = p_key) then return; end if;
  select * into t from treatment_plans where id = p_plan;
  if t.id is null then raise exception 'not_allowed'; end if;
  p := clinical_guard(t.patient_id);
  d := check_plan_item(p.clinic_id, p_service, p_description, tooth, p_price);
  insert into treatment_plan_items (plan_id, service_id, description, tooth, step_no, quoted_price, client_key, created_by)
    values (t.id, p_service, d, tooth, coalesce((select max(step_no) from treatment_plan_items where plan_id = t.id), 0) + 1, p_price, p_key, auth.uid())
    returning id into iid;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'treatment_plan_items', iid, p.id);
end $$;

-- Change the price of a treatment that isn't done or cancelled.
create or replace function set_plan_item_price(p_item uuid, p_price numeric) returns void
language plpgsql security definer set search_path = public as $$
declare i treatment_plan_items := plan_item_guard(p_item); t treatment_plans;
begin
  if i.status::text = 'completed' then raise exception 'item_done'; end if;
  if i.status::text = 'cancelled' then raise exception 'item_cancelled'; end if;
  if p_price is null or p_price < 0 or p_price <> round(p_price, 2) or p_price > 9999999 then raise exception 'bad_amount'; end if;
  if p_price = i.quoted_price then return; end if;
  select * into t from treatment_plans where id = i.plan_id;
  update treatment_plan_items set quoted_price = p_price where id = i.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (t.clinic_id, auth.uid(), 'change_price', 'treatment_plan_items', i.id, t.patient_id);
end $$;

-- Done: adds the fee to the patient's balance exactly once. A second tap does nothing.
-- The fee says "Treatment plan: <plan name>", never the treatment or the tooth, because all staff see fees.
create or replace function complete_plan_item(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i treatment_plan_items := plan_item_guard(p_item); t treatment_plans; p patients; bid uuid;
begin
  if i.status::text = 'completed' then return; end if;
  if i.status::text = 'cancelled' then raise exception 'item_cancelled'; end if;
  select * into t from treatment_plans where id = i.plan_id;
  p := money_guard(t.patient_id);
  update treatment_plan_items set status = 'completed', completed_at = now(), completed_by = auth.uid() where id = i.id;
  if i.quoted_price > 0 and not exists (select 1 from bill_lines where plan_item_id = i.id) then
    insert into bills (clinic_id, branch_id, patient_id, bill_no, created_by)
      values (p.clinic_id, p.branch_id, p.id, 'HC-' || lpad(nextval('bill_no_seq')::text, 5, '0'), auth.uid()) returning id into bid;
    insert into bill_lines (bill_id, plan_item_id, service_id, description, unit_price, created_by)
      values (bid, i.id, i.service_id, 'Treatment plan: ' || left(t.title, 180), i.quoted_price, auth.uid());
    insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'bills', bid, p.id);
  end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'done', 'treatment_plan_items', i.id, p.id);
end $$;

-- Undo "done" on the same day, while nothing has been paid on its fee. The fee is voided (kept, crossed out).
create or replace function undo_plan_item(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i treatment_plan_items := plan_item_guard(p_item); t treatment_plans; l bill_lines;
begin
  if i.status::text <> 'completed' then return; end if;   -- already undone (a second tap)
  if i.completed_at is null or (i.completed_at at time zone 'Asia/Manila')::date <> clinic_today() then raise exception 'undo_too_late'; end if;
  select * into t from treatment_plans where id = i.plan_id;
  select * into l from bill_lines where plan_item_id = i.id;
  if l.id is not null then
    if exists (select 1 from payments where bill_id = l.bill_id and not is_void) then raise exception 'has_payments'; end if;
    -- unlinked, so marking it done again later adds a new fee
    update bill_lines set plan_item_id = null, is_void = true where id = l.id;
    update bills set status = 'void', void_reason = coalesce(void_reason, 'Undo: treatment marked done by mistake'), voided_by = coalesce(voided_by, auth.uid())
     where id = l.bill_id;
    insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (t.clinic_id, auth.uid(), 'void', 'bills', l.bill_id, t.patient_id);
  end if;
  update treatment_plan_items set status = 'proposed', completed_at = null, completed_by = null where id = i.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (t.clinic_id, auth.uid(), 'undo', 'treatment_plan_items', i.id, t.patient_id);
end $$;

-- Cancel a treatment that isn't done, with a reason. It stays on the plan, crossed out.
create or replace function cancel_plan_item(p_item uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare i treatment_plan_items := plan_item_guard(p_item); t treatment_plans;
begin
  if i.status::text = 'cancelled' then return; end if;   -- a second tap
  if i.status::text = 'completed' then raise exception 'item_done'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'need_reason'; end if;
  select * into t from treatment_plans where id = i.plan_id;
  update treatment_plan_items set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = trim(left(p_reason, 200)) where id = i.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (t.clinic_id, auth.uid(), 'cancel', 'treatment_plan_items', i.id, t.patient_id);
end $$;

-- ---------- Access ----------
revoke execute on function plan_header_check(uuid, text, uuid, date), check_plan_item(uuid, uuid, text, text, numeric), plan_item_guard(uuid),
  patient_balance(uuid), plan_summaries(uuid), plan_estimate(uuid), get_plans(uuid), create_plan(uuid, uuid, text, uuid, date, jsonb),
  edit_plan(uuid, text, uuid, date), add_plan_item(uuid, uuid, uuid, text, text, numeric), set_plan_item_price(uuid, numeric),
  complete_plan_item(uuid), undo_plan_item(uuid), cancel_plan_item(uuid, text) from public, anon, authenticated;
grant execute on function patient_balance(uuid), plan_summaries(uuid), plan_estimate(uuid), get_plans(uuid), create_plan(uuid, uuid, text, uuid, date, jsonb),
  edit_plan(uuid, text, uuid, date), add_plan_item(uuid, uuid, uuid, text, text, numeric), set_plan_item_price(uuid, numeric),
  complete_plan_item(uuid), undo_plan_item(uuid), cancel_plan_item(uuid, text) to authenticated;

commit;
notify pgrst, 'reload schema';
