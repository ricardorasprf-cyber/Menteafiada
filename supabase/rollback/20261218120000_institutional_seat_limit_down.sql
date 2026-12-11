-- Reversão de 20261218120000_institutional_seat_limit.sql.
-- Aborta se alguma escola já tiver vaga ou convite acima da 5ª: para reverter, o gestor
-- precisa revogar essas vagas antes (a reversão não apaga convites nem educadores).
-- Apaga o limite ampliado das escolas e o histórico de ampliações: exporte
-- institutional_seat_limit_changes antes, se precisar guardar o registro.
begin;

do $$
begin
  if exists (select 1 from public.institutional_educator_seats where seat_number > 5) then
    raise exception 'Há vagas acima da 5ª; revogue-as antes de reverter.' using errcode = 'ISL02';
  end if;
end
$$;

drop function if exists public.set_institutional_seat_limit(bigint, text, integer);
drop trigger if exists guard_institutional_seat_limit on public.institutional_educator_seats;
drop function if exists public.guard_institutional_seat_limit();

alter table public.institutional_educator_seats
  drop constraint if exists institutional_educator_seats_seat_number_check,
  add constraint institutional_educator_seats_seat_number_check check (seat_number between 1 and 5);

-- Funções como em 20261205220000 e 20261204210000.
create or replace function public.manage_institutional_educator_seat(
  p_organization_id bigint, p_manager text, p_email text, p_revoke_seat smallint
) returns text language plpgsql security definer set search_path = '' as $$
declare
  free_seat smallint;
begin
  perform 1 from public.organizations
    where id = p_organization_id and manager_id = p_manager for update;
  if not found then return 'forbidden'; end if;

  if p_revoke_seat is not null then
    delete from public.institutional_educator_seats
      where organization_id = p_organization_id and seat_number = p_revoke_seat;
    return 'revoked';
  end if;

  if p_email is null or length(p_email) > 254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return 'invalid_email';
  end if;
  if not exists (
    select 1 from public.pix_charges
    where organization_id = p_organization_id and clerk_id = p_manager and access_until > now()
  ) then return 'inactive'; end if;
  if exists (
    select 1 from public.institutional_educator_seats
    where organization_id = p_organization_id and invitation_email = p_email
  ) then return 'already_invited'; end if;

  select min(candidate) into free_seat from pg_catalog.generate_series(1, 5) candidate
    where not exists (
      select 1 from public.institutional_educator_seats
      where organization_id = p_organization_id and seat_number = candidate
    );
  if free_seat is null then return 'full'; end if;
  insert into public.institutional_educator_seats (organization_id, seat_number, invitation_email)
    values (p_organization_id, free_seat, p_email);
  return 'invited';
end;
$$;

create or replace function public.assign_institutional_educator(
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

revoke all on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.assign_institutional_educator(bigint, text, text) from public, anon, authenticated;
grant execute on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.assign_institutional_educator(bigint, text, text) to service_role;

drop table if exists public.institutional_seat_limit_changes;

revoke insert (name, manager_id), update (name) on public.organizations from service_role;
grant insert, update on public.organizations to service_role;
alter table public.organizations drop column if exists educator_seat_limit;

commit;
