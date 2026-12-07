-- Desfaz 20261212120000_institutional_owner_grant.
-- Atenção: remove as liberações manuais (source = 'owner_grant'), que não existem sem a coluna;
-- as escolas criadas pela liberação ficam em organizations. Cobranças Pix não são tocadas.
begin;
drop function if exists public.grant_institutional_access(text, text, text, text, text);
delete from public.pix_charges where source = 'owner_grant';
alter table public.pix_charges
  drop constraint if exists pix_charges_owner_grant_shape,
  drop constraint if exists pix_charges_amount_check,
  add constraint pix_charges_amount_check check (amount > 0),
  drop column source;
commit;
