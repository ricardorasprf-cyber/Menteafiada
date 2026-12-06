begin;

alter table public.pix_charges
  drop constraint pix_charges_plan_id_check,
  add constraint pix_charges_plan_id_check
    check (plan_id in ('student_pro', 'creator_pro', 'manager')),
  add column organization_id bigint references public.organizations(id),
  add constraint pix_charges_institutional_organization_check
    check ((plan_id = 'manager') = (organization_id is not null));

create table public.institutional_educator_seats (
  organization_id bigint not null references public.organizations(id),
  seat_number smallint not null check (seat_number between 1 and 5),
  educator_clerk_id text not null check (length(btrim(educator_clerk_id)) > 0),
  primary key (organization_id, seat_number),
  unique (organization_id, educator_clerk_id)
);
alter table public.institutional_educator_seats enable row level security;
revoke all on public.institutional_educator_seats from public, anon, authenticated;
grant select on public.institutional_educator_seats to service_role;

-- Only the organization manager can start an institutional purchase.
create function public.guard_institutional_pix_organization()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.plan_id = 'manager' then
    if not exists (
      select 1 from public.organizations
      where id = new.organization_id and manager_id = new.clerk_id
    ) then
      raise exception 'Organization does not belong to buyer' using errcode = 'PXP02';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_institutional_pix_organization() from public, anon, authenticated;
create trigger guard_institutional_pix_organization before insert on public.pix_charges
  for each row execute function public.guard_institutional_pix_organization();

create function public.assign_institutional_educator(
  p_organization_id bigint, p_manager text, p_educator text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  free_seat smallint;
begin
  perform 1 from public.organizations
    where id = p_organization_id and manager_id = p_manager for update;
  if not found then return 'forbidden'; end if;
  if not exists (
    select 1 from public.pix_charges
    where organization_id = p_organization_id and clerk_id = p_manager
      and access_until > now()
  ) then return 'inactive'; end if;
  if not exists (
    select 1 from public.profiles
    where clerk_id = p_educator and org_id = p_organization_id
  ) then return 'invalid_member'; end if;
  if exists (
    select 1 from public.institutional_educator_seats
    where organization_id = p_organization_id and educator_clerk_id = p_educator
  ) then return 'already_assigned'; end if;

  select min(candidate) into free_seat from pg_catalog.generate_series(1, 5) candidate
    where not exists (
      select 1 from public.institutional_educator_seats
      where organization_id = p_organization_id and seat_number = candidate
    );
  if free_seat is null then return 'full'; end if;
  insert into public.institutional_educator_seats values (p_organization_id, free_seat, p_educator);
  return 'assigned';
end;
$$;
revoke all on function public.assign_institutional_educator(bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.assign_institutional_educator(bigint, text, text) to service_role;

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
  if charge.organization_id is not null then
    perform 1 from public.organizations
      where id = charge.organization_id and manager_id = charge.clerk_id for update;
    if not found then return 'invalid_organization'; end if;
  end if;
  select greatest(confirmed_at, max(access_until)) + case charge.billing_cycle when 'monthly' then interval '1 month' else interval '1 year' end
    into expires_at from public.pix_charges where clerk_id = charge.clerk_id and plan_id = charge.plan_id
      and organization_id is not distinct from charge.organization_id;

  insert into public.payment_transactions (
    clerk_id, payer_name, payer_email, plan_id, plan_name, billing_cycle, payment_method,
    gateway_provider, gateway_tx_id, gross_amount, gateway_fee, net_amount, status, paid_at
  ) values (
    charge.clerk_id, charge.payer_name, charge.payer_email, charge.plan_id,
    case charge.plan_id when 'student_pro' then 'Aluno Pro' when 'manager' then 'Institucional / Escola' else 'Educador Pro' end, charge.billing_cycle, 'pix', 'mercadopago', p_payment_id, charge.amount, null, null, 'approved', confirmed_at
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
