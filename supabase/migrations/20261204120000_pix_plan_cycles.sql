begin;

alter table public.pix_charges
  add column plan_id text not null default 'creator_pro' check (plan_id in ('student_pro', 'creator_pro')),
  add column billing_cycle text not null default 'annual' check (billing_cycle in ('monthly', 'annual'));

create function public.guard_pix_plan_switch()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.clerk_id, 1));
  if exists (
    select 1 from public.pix_charges
    where clerk_id = new.clerk_id and plan_id <> new.plan_id and access_until > now()
  ) then
    raise exception 'Active Pix plan prevents switching' using errcode = 'PXP01';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_pix_plan_switch() from public, anon, authenticated;
create trigger guard_pix_plan_switch before insert on public.pix_charges
  for each row execute function public.guard_pix_plan_switch();

create or replace function public.confirm_pix_charge(
  p_reference uuid, p_order_id text, p_payment_id text, p_amount numeric
) returns text language plpgsql set search_path = '' as $$
declare
  charge public.pix_charges%rowtype;
  confirmed_at timestamptz := now();
  expires_at timestamptz;
begin
  select * into charge from public.pix_charges
    where reference = p_reference and order_id = p_order_id for update;
  if not found then return 'unknown_charge'; end if;
  if charge.amount is distinct from p_amount then return 'amount_mismatch'; end if;
  if charge.access_until is not null then return 'already_confirmed'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(charge.clerk_id, 1));
  select greatest(confirmed_at, max(access_until)) + case charge.billing_cycle when 'monthly' then interval '1 month' else interval '1 year' end
    into expires_at from public.pix_charges where clerk_id = charge.clerk_id and plan_id = charge.plan_id;

  insert into public.payment_transactions (
    clerk_id, payer_name, payer_email, plan_id, plan_name, billing_cycle, payment_method,
    gateway_provider, gateway_tx_id, gross_amount, gateway_fee, net_amount, status, paid_at
  ) values (
    charge.clerk_id, charge.payer_name, charge.payer_email, charge.plan_id,
    case charge.plan_id when 'student_pro' then 'Aluno Pro' else 'Educador Pro' end, charge.billing_cycle, 'pix', 'mercadopago', p_payment_id, charge.amount, null, null, 'approved', confirmed_at
  );
  update public.pix_charges set pending = false, access_until = expires_at
    where reference = p_reference;
  return 'confirmed';
end;
$$;
revoke all on function public.confirm_pix_charge(uuid, text, text, numeric)
  from public, anon, authenticated;
grant execute on function public.confirm_pix_charge(uuid, text, text, numeric) to service_role;

commit;
