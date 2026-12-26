-- Step 3: treatment fees, payments, braces contracts and the braces calendar.
-- Run ONCE in the `dental-clinic-system` project, after 5-chart-surgery.sql. Safe to run again. Keeps all records.

-- HMO as a way to pay (must be on its own, before the rest)
alter type payment_method add value if not exists 'hmo';

begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tooth_records' and column_name = 'surgery') then
    raise exception 'Run 5-chart-surgery.sql first, in the dental-clinic-system project.';
  end if;
end $$;

-- client_key: made once per form, so sending the same form twice saves it once
alter table payments add column if not exists created_at timestamptz not null default now(),
  add column if not exists client_key uuid unique, add column if not exists void_reason text, add column if not exists voided_by uuid references staff(user_id);
alter table bills add column if not exists client_key uuid unique, add column if not exists void_reason text,
  add column if not exists voided_by uuid references staff(user_id), add column if not exists created_by uuid references staff(user_id);
alter table bill_lines add column if not exists service_id uuid references services(id), add column if not exists discount_reason text;
alter table braces_contracts add column if not exists client_key uuid unique, add column if not exists note text;
alter table braces_contracts alter column dentist_id drop not null;
alter table braces_adjustments add column if not exists came_on date;
create sequence if not exists bill_no_seq;
create unique index if not exists one_active_braces_contract on braces_contracts (patient_id) where status = 'active';
create index if not exists braces_due_idx on braces_adjustments (due_date) where status = 'scheduled';
drop view if exists patient_balances;

-- ---------- Inside helpers (nobody can call these directly) ----------

create or replace function clinic_today() returns date language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Manila')::date $$;

-- Staff of this patient's clinic only. Locks the patient, so two people can't change the same account at the same moment.
create or replace function money_guard(p_patient uuid) returns patients
language plpgsql security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient for update;
  if p.id is null or is_staff(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  p.branch_id := coalesce(p.branch_id, (select id from branches where clinic_id = p.clinic_id order by name limit 1));
  return p;
end $$;

create or replace function bill_left(p_bill uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when b.status = 'void' then 0 else
    coalesce((select sum(l.qty * l.unit_price - l.discount) from bill_lines l where l.bill_id = b.id and not l.is_void), 0)
    - coalesce((select sum(x.amount) from payments x where x.bill_id = b.id and not x.is_void), 0) end
  from bills b where b.id = p_bill
$$;
create or replace function contract_left(p_contract uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when c.status = 'cancelled' then 0 else
    c.total_fee - coalesce((select sum(x.amount) from payments x where x.braces_contract_id = c.id and not x.is_void), 0) end
  from braces_contracts c where c.id = p_contract
$$;

create or replace function take_payment(p patients, p_bill uuid, p_contract uuid, p_amount numeric, p_method text, p_ref text, p_day date, p_key uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid; remaining numeric := case when p_bill is not null then bill_left(p_bill) else contract_left(p_contract) end;
begin
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then raise exception 'bad_amount'; end if;
  if remaining is null or p_amount > remaining then raise exception 'too_much'; end if;
  if p_method is null or p_method not in ('cash', 'gcash', 'maya', 'bank_transfer', 'card', 'hmo') then raise exception 'pick_method'; end if;
  if p_day is null or p_day > clinic_today() then raise exception 'future_day'; end if;
  insert into payments (clinic_id, branch_id, patient_id, bill_id, braces_contract_id, amount, method, reference_no, paid_at, received_by, client_key)
    values (p.clinic_id, p.branch_id, p.id, p_bill, p_contract, p_amount, p_method::payment_method, nullif(trim(left(p_ref, 60)), ''),
      case when p_day = clinic_today() then now() else (p_day + time '12:00') at time zone 'Asia/Manila' end, auth.uid(), p_key)
    returning id into pid;
  if p_bill is not null then update bills set status = case when bill_left(p_bill) = 0 then 'paid' else 'open' end::bill_status where id = p_bill; end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'payments', pid, p.id);
  return pid;
end $$;

-- ---------- What staff can do ----------

-- Everything about money for one patient
create or replace function get_account(p_patient uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare p patients;
begin
  select * into p from patients where id = p_patient;
  if p.id is null or is_staff(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  return json_build_object(
    'braces', (select coalesce(json_agg(c order by c.status = 'active' desc, c.start_date desc), '[]') from (
        select k.id, k.status, k.total_fee, k.monthly_fee, k.months, k.start_date, k.note, contract_left(k.id) as balance,
          coalesce((select sum(x.amount) from payments x where x.braces_contract_id = k.id and not x.is_void), 0) as paid,
          (select coalesce(json_agg(json_build_object('id', a.id, 'due', a.due_date, 'came_on', a.came_on, 'status',
              case when a.status = 'scheduled' and a.due_date < clinic_today() then 'missed' else a.status::text end) order by a.due_date desc), '[]')
             from braces_adjustments a where a.contract_id = k.id) as visits
        from braces_contracts k where k.patient_id = p.id) c),
    'fees', (select coalesce(json_agg(f order by f.created_at desc), '[]') from (
        select b.id, b.bill_no, b.status, b.created_at, b.void_reason, bill_left(b.id) as balance, l.description, l.unit_price as price, l.discount, l.discount_reason,
          (b.created_at at time zone 'Asia/Manila')::date = clinic_today() or is_dentist(p.clinic_id) as can_void
        from bills b join bill_lines l on l.bill_id = b.id where b.patient_id = p.id) f),
    'payments', (select coalesce(json_agg(y order by y.paid_at desc, y.created_at desc), '[]') from (
        select x.id, x.amount, x.method, x.reference_no as ref, x.paid_at, x.created_at, x.bill_id, x.braces_contract_id as contract_id, x.is_void, x.void_reason, s.full_name as by,
          not x.is_void and ((x.created_at at time zone 'Asia/Manila')::date = clinic_today() or is_dentist(p.clinic_id)) as can_void
        from payments x left join staff s on s.user_id = x.received_by where x.patient_id = p.id) y));
end $$;

-- A treatment fee, with an optional first payment
create or replace function add_fee(p_patient uuid, p_key uuid, p_service uuid, p_description text, p_price numeric, p_discount numeric, p_discount_reason text,
  p_pay numeric, p_method text, p_ref text, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare p patients := money_guard(p_patient); bid uuid; d numeric := coalesce(p_discount, 0);
begin
  if exists (select 1 from bills where client_key = p_key) then return; end if;
  if coalesce(trim(p_description), '') = '' then raise exception 'need_description'; end if;
  if p_price is null or p_price <= 0 or p_price <> round(p_price, 2) or p_price > 9999999 then raise exception 'bad_amount'; end if;
  if d < 0 or d > p_price or d <> round(d, 2) then raise exception 'bad_discount'; end if;
  if p_service is not null and not exists (select 1 from services where id = p_service and clinic_id = p.clinic_id) then raise exception 'bad_details'; end if;
  insert into bills (clinic_id, branch_id, patient_id, bill_no, client_key, created_by, status)
    values (p.clinic_id, p.branch_id, p.id, 'HC-' || lpad(nextval('bill_no_seq')::text, 5, '0'), p_key, auth.uid(), case when d = p_price then 'paid' else 'open' end::bill_status) returning id into bid;
  insert into bill_lines (bill_id, service_id, description, unit_price, discount, discount_reason, created_by)
    values (bid, p_service, trim(left(p_description, 200)), p_price, d, case when d > 0 then nullif(trim(left(p_discount_reason, 100)), '') end, auth.uid());
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'bills', bid, p.id);
  if coalesce(p_pay, 0) <> 0 then perform take_payment(p, bid, null, p_pay, p_method, p_ref, p_day, p_key); end if;
end $$;

create or replace function add_payment(p_patient uuid, p_key uuid, p_bill uuid, p_contract uuid, p_amount numeric, p_method text, p_ref text, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare p patients := money_guard(p_patient); pid uuid;
begin
  if exists (select 1 from payments where client_key = p_key) then return; end if;
  if (p_bill is null) = (p_contract is null)
     or (p_bill is not null and not exists (select 1 from bills where id = p_bill and patient_id = p.id))
     or (p_contract is not null and not exists (select 1 from braces_contracts where id = p_contract and patient_id = p.id)) then raise exception 'bad_details'; end if;
  pid := take_payment(p, p_bill, p_contract, p_amount, p_method, p_ref, p_day, p_key);
  -- settles the oldest "pay later" visit
  update braces_adjustments set status = 'came_in', payment_id = pid
   where id = (select id from braces_adjustments where contract_id = p_contract and status = 'pay_later' order by due_date limit 1);
end $$;

create or replace function start_braces(p_patient uuid, p_key uuid, p_total numeric, p_monthly numeric, p_start date, p_next date, p_note text,
  p_pay numeric, p_method text, p_ref text, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare p patients := money_guard(p_patient); cid uuid; m numeric := coalesce(p_monthly, 0); down numeric := coalesce(p_pay, 0);
begin
  if exists (select 1 from braces_contracts where client_key = p_key) then return; end if;
  if exists (select 1 from braces_contracts where patient_id = p.id and status = 'active') then raise exception 'has_contract'; end if;
  if p_total is null or p_total <= 0 or p_total <> round(p_total, 2) or p_total > 9999999 or m < 0 or m > p_total or m <> round(m, 2) then raise exception 'bad_amount'; end if;
  if p_start is null or p_start > clinic_today() then raise exception 'future_day'; end if;
  if p_next is null or p_next <= p_start then raise exception 'bad_next'; end if;
  insert into braces_contracts (clinic_id, branch_id, patient_id, dentist_id, total_fee, down_payment, monthly_fee, months, start_date, note, client_key)
    values (p.clinic_id, p.branch_id, p.id, (select user_id from staff where user_id = auth.uid() and role in ('dentist', 'owner')), p_total, greatest(down, 0), m,
      case when m > 0 then least(60, greatest(1, ceil((p_total - greatest(down, 0)) / m)))::int else 1 end, p_start, nullif(trim(left(p_note, 200)), ''), p_key)
    returning id into cid;
  insert into braces_adjustments (contract_id, due_date) values (cid, p_next);
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'insert', 'braces_contracts', cid, p.id);
  if down <> 0 then perform take_payment(p, null, cid, down, p_method, p_ref, p_day, p_key); end if;
end $$;

-- The patient came for an adjustment: records it, the payment (or pay later), and the next date.
create or replace function braces_visit(p_contract uuid, p_key uuid, p_day date, p_pay numeric, p_method text, p_ref text, p_next date) returns void
language plpgsql security definer set search_path = public as $$
declare p patients; k braces_contracts; a braces_adjustments; pid uuid;
begin
  select * into k from braces_contracts where id = p_contract;
  p := money_guard(k.patient_id);
  if exists (select 1 from braces_adjustments where contract_id = k.id and id = p_key) then return; end if;  -- same form sent twice
  select * into k from braces_contracts where id = p_contract;
  if k.status <> 'active' then raise exception 'contract_closed'; end if;
  if p_day is null or p_day > clinic_today() then raise exception 'future_day'; end if;
  if p_next is not null and p_next <= p_day then raise exception 'bad_next'; end if;
  if coalesce(p_pay, 0) <> 0 then pid := take_payment(p, null, k.id, p_pay, p_method, p_ref, p_day, p_key); end if;
  select * into a from braces_adjustments where contract_id = k.id and status = 'scheduled' order by due_date limit 1;
  if a.id is null then
    insert into braces_adjustments (contract_id, due_date) values (k.id, p_day)
      on conflict (contract_id, due_date) do update set note = braces_adjustments.note returning * into a;
  end if;
  update braces_adjustments set came_on = p_day, payment_id = pid,
    status = case when pid is null and contract_left(k.id) > 0 then 'pay_later' else 'came_in' end::adjustment_status where id = a.id;
  if p_next is not null then
    delete from braces_adjustments where contract_id = k.id and status = 'scheduled';
    insert into braces_adjustments (id, contract_id, due_date) values (p_key, k.id, p_next);
  end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'visit', 'braces_adjustments', a.id, p.id);
exception when unique_violation then raise exception 'same_day';
end $$;

create or replace function set_next_adjustment(p_contract uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare p patients; k braces_contracts;
begin
  select * into k from braces_contracts where id = p_contract;
  p := money_guard(k.patient_id);
  if k.status <> 'active' then raise exception 'contract_closed'; end if;
  if p_date is null or p_date < clinic_today() then raise exception 'past_day'; end if;
  delete from braces_adjustments where contract_id = k.id and status = 'scheduled';
  insert into braces_adjustments (contract_id, due_date) values (k.id, p_date);
exception when unique_violation then raise exception 'same_day';
end $$;

-- Dentist only: change the terms, or close the contract ('completed' or 'cancelled')
create or replace function edit_braces(p_contract uuid, p_total numeric, p_monthly numeric, p_note text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare p patients; k braces_contracts;
begin
  select * into k from braces_contracts where id = p_contract;
  p := money_guard(k.patient_id);
  if is_dentist(p.clinic_id) is not true then raise exception 'not_allowed'; end if;
  if k.status <> 'active' then raise exception 'contract_closed'; end if;
  if p_status not in ('active', 'completed', 'cancelled') then raise exception 'bad_details'; end if;
  if p_total is null or p_total <= 0 or p_total <> round(p_total, 2) or p_total > 9999999 or coalesce(p_monthly, 0) < 0 or coalesce(p_monthly, 0) > p_total
     or p_total < k.total_fee - contract_left(k.id) then raise exception 'below_paid'; end if;
  update braces_contracts set total_fee = p_total, monthly_fee = coalesce(p_monthly, 0), note = nullif(trim(left(p_note, 200)), ''), status = p_status::contract_status where id = k.id;
  if p_status <> 'active' then delete from braces_adjustments where contract_id = k.id and status = 'scheduled'; end if;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), p_status, 'braces_contracts', k.id, p.id);
end $$;

-- Mistakes are voided, never erased. Anyone on staff can void on the day it was entered; after that, only the dentist.
create or replace function void_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare p patients; x payments;
begin
  select * into x from payments where id = p_payment;
  p := money_guard(x.patient_id);
  if (x.created_at at time zone 'Asia/Manila')::date <> clinic_today() and is_dentist(p.clinic_id) is not true then raise exception 'void_dentist'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'need_reason'; end if;
  update payments set is_void = true, void_reason = trim(left(p_reason, 200)), voided_by = auth.uid() where id = x.id and not is_void;
  update bills set status = 'open' where id = x.bill_id and status = 'paid' and bill_left(x.bill_id) > 0;
  update braces_adjustments set status = 'pay_later', payment_id = null where payment_id = x.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'void', 'payments', x.id, p.id);
end $$;

create or replace function void_fee(p_bill uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare p patients; b bills;
begin
  select * into b from bills where id = p_bill;
  p := money_guard(b.patient_id);
  if (b.created_at at time zone 'Asia/Manila')::date <> clinic_today() and is_dentist(p.clinic_id) is not true then raise exception 'void_dentist'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'need_reason'; end if;
  if exists (select 1 from payments where bill_id = b.id and not is_void) then raise exception 'has_payments'; end if;
  update bills set status = 'void', void_reason = trim(left(p_reason, 200)), voided_by = auth.uid() where id = b.id;
  insert into audit_log (clinic_id, actor, action, table_name, row_id, patient_id) values (p.clinic_id, auth.uid(), 'void', 'bills', b.id, p.id);
end $$;

-- Braces visits in a date range, plus everyone who missed their date (whatever the month)
create or replace function braces_calendar(p_from date, p_to date) returns table (
  id uuid, contract_id uuid, patient_id uuid, name text, phone text, email text, due date, came_on date, status text, monthly numeric, balance numeric)
language sql stable security definer set search_path = public as $$
  select a.id, k.id, p.id, p.first_name || ' ' || p.last_name, p.phone, p.email, a.due_date, a.came_on,
         case when a.status = 'scheduled' and a.due_date < clinic_today() then 'missed' else a.status::text end, k.monthly_fee, contract_left(k.id)
  from braces_adjustments a join braces_contracts k on k.id = a.contract_id join patients p on p.id = k.patient_id
  where is_staff(k.clinic_id) and (a.due_date between p_from and p_to or (a.status = 'scheduled' and a.due_date < clinic_today()))
  order by a.due_date, p.last_name
$$;

create or replace function money_today() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'collected', (select coalesce(sum(amount), 0) from payments where clinic_id = s.clinic_id and not is_void and (paid_at at time zone 'Asia/Manila')::date = clinic_today()),
    'braces_due', (select count(*) from braces_adjustments a join braces_contracts k on k.id = a.contract_id where k.clinic_id = s.clinic_id and a.status = 'scheduled' and a.due_date = clinic_today()),
    'braces_missed', (select count(*) from braces_adjustments a join braces_contracts k on k.id = a.contract_id where k.clinic_id = s.clinic_id and a.status = 'scheduled' and a.due_date < clinic_today()))
  from staff s where s.user_id = auth.uid() and s.is_active
$$;

-- ---------- Access: money only changes through the functions above ----------
revoke insert, update, delete on bills, bill_lines, payments, braces_contracts, braces_adjustments from authenticated;
revoke execute on function clinic_today(), money_guard(uuid), bill_left(uuid), contract_left(uuid), take_payment(patients, uuid, uuid, numeric, text, text, date, uuid),
  get_account(uuid), add_fee(uuid, uuid, uuid, text, numeric, numeric, text, numeric, text, text, date), add_payment(uuid, uuid, uuid, uuid, numeric, text, text, date),
  start_braces(uuid, uuid, numeric, numeric, date, date, text, numeric, text, text, date), braces_visit(uuid, uuid, date, numeric, text, text, date),
  set_next_adjustment(uuid, date), edit_braces(uuid, numeric, numeric, text, text), void_payment(uuid, text), void_fee(uuid, text),
  braces_calendar(date, date), money_today() from public, anon, authenticated;
grant execute on function get_account(uuid), add_fee(uuid, uuid, uuid, text, numeric, numeric, text, numeric, text, text, date), add_payment(uuid, uuid, uuid, uuid, numeric, text, text, date),
  start_braces(uuid, uuid, numeric, numeric, date, date, text, numeric, text, text, date), braces_visit(uuid, uuid, date, numeric, text, text, date),
  set_next_adjustment(uuid, date), edit_braces(uuid, numeric, numeric, text, text), void_payment(uuid, text), void_fee(uuid, text),
  braces_calendar(date, date), money_today() to authenticated;

commit;
notify pgrst, 'reload schema';
