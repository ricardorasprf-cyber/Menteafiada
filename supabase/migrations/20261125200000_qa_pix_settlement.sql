-- Homologação isolada. As cobranças de teste são vinculadas antes da confirmação.
create table public.qa_pix_charges (
  external_reference text primary key,
  order_id text not null unique,
  clerk_id text not null,
  payer_name text not null,
  payer_email text,
  expected_cents integer not null check (expected_cents > 0),
  paid_at timestamptz,
  access_until timestamptz,
  check ((paid_at is null) = (access_until is null))
);

create index qa_pix_charges_access_idx
  on public.qa_pix_charges (clerk_id, access_until desc)
  where paid_at is not null;

alter table public.qa_pix_charges enable row level security;
revoke all on public.qa_pix_charges from public, anon, authenticated;
grant select, insert, update on public.qa_pix_charges to service_role;

revoke select on public.payment_transactions from public, anon, authenticated;
grant select, insert on public.payment_transactions to service_role;

create function public.confirm_qa_pix_charge(
  p_reference text, p_order_id text, p_payment_id text, p_amount_cents integer
) returns text
language plpgsql
set search_path = ''
as $$
declare
  charge public.qa_pix_charges%rowtype;
  confirmed_at timestamptz := now();
  expires_at timestamptz;
begin
  select * into charge from public.qa_pix_charges
  where external_reference = p_reference and order_id = p_order_id
  for update;

  if not found then return 'unknown_charge'; end if;
  if charge.expected_cents is distinct from p_amount_cents then return 'amount_mismatch'; end if;
  if charge.paid_at is not null then return 'already_confirmed'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(charge.clerk_id, 0));
  select greatest(confirmed_at, max(access_until)) + interval '1 year'
    into expires_at
  from public.qa_pix_charges
  where clerk_id = charge.clerk_id and paid_at is not null;

  insert into public.payment_transactions (
    clerk_id, payer_name, payer_email, plan_id, plan_name, billing_cycle,
    payment_method, gateway_provider, gateway_tx_id, gross_amount, gateway_fee,
    net_amount, status, paid_at
  ) values (
    charge.clerk_id, charge.payer_name, charge.payer_email, 'creator_pro',
    'Educador Pro', 'annual', 'pix', 'mercadopago', p_payment_id,
    p_amount_cents / 100.0, 0, p_amount_cents / 100.0, 'approved', confirmed_at
  );

  update public.qa_pix_charges set paid_at = confirmed_at, access_until = expires_at
  where external_reference = charge.external_reference;

  return 'confirmed';
end;
$$;

revoke all on function public.confirm_qa_pix_charge(text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.confirm_qa_pix_charge(text, text, text, integer)
  to service_role;
