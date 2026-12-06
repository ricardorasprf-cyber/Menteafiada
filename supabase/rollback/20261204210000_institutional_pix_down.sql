-- Reverte o Pix Institucional. Só execute se não houver cobranças 'manager' aprovadas.
-- Depois, reaplique confirm_pix_charge de 20261204120000_pix_plan_cycles.sql.
begin;
drop trigger if exists guard_institutional_pix_organization on public.pix_charges;
drop function if exists public.guard_institutional_pix_organization();
drop function if exists public.assign_institutional_educator(bigint, text, text);
drop table if exists public.institutional_educator_seats;
alter table public.pix_charges
  drop constraint if exists pix_charges_institutional_organization_check,
  drop column if exists organization_id,
  drop constraint pix_charges_plan_id_check,
  add constraint pix_charges_plan_id_check check (plan_id in ('student_pro', 'creator_pro'));
commit;
