-- Reversão de 20261206130000_pix_refunds.sql. Não altera lançamentos já marcados
-- como 'refunded'; revise-os manualmente antes, se necessário.
begin;
drop function if exists public.refund_pix_charge(uuid, text, text);
commit;
