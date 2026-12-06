begin;

alter table public.institutional_educator_seats
  alter column educator_clerk_id drop not null,
  add column invitation_email text,
  add constraint institutional_seat_has_recipient
    check (educator_clerk_id is not null or invitation_email is not null),
  add constraint institutional_seat_email_normalized
    check (invitation_email = lower(btrim(invitation_email)) and length(invitation_email) between 3 and 254);

create unique index institutional_seat_one_invitation_per_email
  on public.institutional_educator_seats (organization_id, invitation_email)
  where invitation_email is not null;

create function public.manage_institutional_educator_seat(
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

create function public.accept_institutional_educator_seat(
  p_organization_id bigint, p_email text, p_educator text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  manager text;
  target_seat smallint;
begin
  select manager_id into manager from public.organizations
    where id = p_organization_id for update;
  if manager is null or manager = p_educator then return 'forbidden'; end if;
  if not exists (
    select 1 from public.pix_charges
    where organization_id = p_organization_id and clerk_id = manager and access_until > now()
  ) then return 'inactive'; end if;

  select seat_number into target_seat from public.institutional_educator_seats
    where organization_id = p_organization_id and invitation_email = p_email
      and educator_clerk_id is null;
  if not found then return 'unavailable'; end if;
  if exists (
    select 1 from public.institutional_educator_seats
    where organization_id = p_organization_id and educator_clerk_id = p_educator
  ) then return 'already_assigned'; end if;

  insert into public.profiles (clerk_id, org_id) values (p_educator, p_organization_id)
  on conflict (clerk_id) do update set org_id = excluded.org_id
    where profiles.org_id is null or profiles.org_id = excluded.org_id;
  if not found then return 'other_school'; end if;

  update public.institutional_educator_seats set educator_clerk_id = p_educator
    where organization_id = p_organization_id and seat_number = target_seat;
  return 'accepted';
end;
$$;

revoke all on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.accept_institutional_educator_seat(bigint, text, text) from public, anon, authenticated;
grant execute on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.accept_institutional_educator_seat(bigint, text, text) to service_role;

commit;
