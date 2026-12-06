-- Estorno e contestação de Pix confirmados.
-- Marca o lançamento original como 'refunded' (sai da receita do proprietário
-- e aparece como estornado no histórico do cliente) e encerra imediatamente a
-- vigência concedida por aquela cobrança. Cobranças anteriores ainda vigentes
-- continuam valendo. Idempotente: reenvios retornam 'already_refunded'.
-- Pode ser aplicada antes ou depois do deploy: sem ela, o webhook responde 502
-- para estornos e o Mercado Pago reenvia a notificação.
begin;

create function public.refund_pix_charge(
  p_reference uuid, p_order_id text, p_payment_id text
) returns text language plpgsql set search_path = '' as $$
declare
  charge public.pix_charges%rowtype;
begin
  select * into charge from public.pix_charges
    where reference = p_reference and order_id = p_order_id for update;
  if not found then return 'unknown_charge'; end if;
  if charge.access_until is null then return 'not_confirmed'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(charge.clerk_id, 1));
  update public.payment_transactions set status = 'refunded'
    where gateway_tx_id = p_payment_id and clerk_id = charge.clerk_id and status = 'approved';
  if not found then
    if exists (select 1 from public.payment_transactions
               where gateway_tx_id = p_payment_id and status = 'refunded') then
      return 'already_refunded';
    end if;
    return 'missing_transaction';
  end if;

  update public.pix_charges set access_until = least(access_until, now())
    where reference = p_reference;
  return 'refunded';
end;
$$;
revoke all on function public.refund_pix_charge(uuid, text, text) from public, anon, authenticated;
grant execute on function public.refund_pix_charge(uuid, text, text) to service_role;
grant update on public.payment_transactions to service_role;

commit;
