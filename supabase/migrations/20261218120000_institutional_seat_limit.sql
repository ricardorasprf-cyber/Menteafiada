-- Limite de vagas de educador por instituição.
-- Cada escola começa com 5 vagas (padrão). Só o proprietário aumenta o limite de uma escola
-- específica, pela RPC set_institutional_seat_limit; nesta etapa o limite nunca diminui.
-- O gestor não ocupa vaga. Convites pendentes reservam vaga. O limite fica na escola e
-- continua valendo nas renovações; o acesso dos educadores segue condicionado à vigência
-- do plano Institucional (pix_charges do gestor), como antes.
begin;

alter table public.organizations
  add column educator_seat_limit smallint not null default 5
    constraint organizations_educator_seat_limit_check check (educator_seat_limit between 5 and 100);
-- O servidor só cria a escola com nome e gestor (compra por Pix) e só renomeia (painel do gestor).
-- O Supabase concede insert e update da tabela inteira ao service_role por padrão; restringe às
-- colunas usadas, para que só a RPC do proprietário altere educator_seat_limit.
revoke insert, update on public.organizations from service_role;
grant insert (name, manager_id), update (name) on public.organizations to service_role;

-- Histórico das ampliações feitas pelo proprietário.
create table public.institutional_seat_limit_changes (
  id bigint generated always as identity primary key,
  organization_id bigint not null references public.organizations(id),
  previous_limit smallint not null,
  new_limit smallint not null,
  changed_by text not null check (length(btrim(changed_by)) > 0),
  changed_at timestamptz not null default now(),
  constraint institutional_seat_limit_changes_increase check (new_limit > previous_limit)
);
alter table public.institutional_seat_limit_changes enable row level security;
revoke all on public.institutional_seat_limit_changes from public, anon, authenticated;
grant select on public.institutional_seat_limit_changes to service_role;

-- A checagem "seat_number between 1 and 5" foi criada sem nome explícito: remove pelo conteúdo.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname from pg_catalog.pg_constraint
    where conrelid = 'public.institutional_educator_seats'::regclass and contype = 'c'
      and pg_catalog.pg_get_constraintdef(oid) ilike '%seat_number%'
  loop
    execute pg_catalog.format('alter table public.institutional_educator_seats drop constraint %I', constraint_name);
  end loop;
end
$$;
alter table public.institutional_educator_seats
  add constraint institutional_educator_seats_seat_number_check check (seat_number >= 1);

-- Segunda barreira: nenhuma vaga acima do limite da escola, mesmo numa gravação direta.
create function public.guard_institutional_seat_limit()
returns trigger language plpgsql set search_path = '' as $$
declare
  seat_limit smallint;
begin
  select educator_seat_limit into seat_limit from public.organizations where id = new.organization_id;
  if seat_limit is null or new.seat_number > seat_limit then
    raise exception 'Seat % is above the institution limit', new.seat_number using errcode = 'ISL01';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_institutional_seat_limit() from public, anon, authenticated;
create trigger guard_institutional_seat_limit
  before insert or update of organization_id, seat_number on public.institutional_educator_seats
  for each row execute function public.guard_institutional_seat_limit();

-- Convite e revogação pelo gestor: vagas de 1 até o limite da escola.
-- A trava da linha da escola serializa convites, revogações e mudanças de limite da mesma escola.
create or replace function public.manage_institutional_educator_seat(
  p_organization_id bigint, p_manager text, p_email text, p_revoke_seat smallint
) returns text language plpgsql security definer set search_path = '' as $$
declare
  seat_limit smallint;
  free_seat smallint;
begin
  select educator_seat_limit into seat_limit from public.organizations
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

  select min(candidate) into free_seat from pg_catalog.generate_series(1, seat_limit) candidate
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

-- Atribuição direta (legado, sem uso no site): mesmo limite e o gestor nunca ocupa vaga.
create or replace function public.assign_institutional_educator(
  p_organization_id bigint, p_manager text, p_educator text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  seat_limit smallint;
  free_seat smallint;
begin
  select educator_seat_limit into seat_limit from public.organizations
    where id = p_organization_id and manager_id = p_manager for update;
  if not found then return 'forbidden'; end if;
  if p_educator = p_manager then return 'self_assign'; end if;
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

  select min(candidate) into free_seat from pg_catalog.generate_series(1, seat_limit) candidate
    where not exists (
      select 1 from public.institutional_educator_seats
      where organization_id = p_organization_id and seat_number = candidate
    );
  if free_seat is null then return 'full'; end if;
  insert into public.institutional_educator_seats (organization_id, seat_number, educator_clerk_id)
    values (p_organization_id, free_seat, p_educator);
  return 'assigned';
end;
$$;

-- Ampliação pelo proprietário. A rota confere o papel no Clerk; aqui o banco confere
-- profiles.role = 'owner'. Status: updated, unchanged, decrease_not_allowed, invalid,
-- not_found, forbidden.
create function public.set_institutional_seat_limit(
  p_organization_id bigint, p_owner text, p_new_limit integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_limit smallint;
begin
  if coalesce(pg_catalog.btrim(p_owner), '') = '' or not exists (
    select 1 from public.profiles where clerk_id = p_owner and role = 'owner'
  ) then
    return pg_catalog.jsonb_build_object('status', 'forbidden');
  end if;
  if p_organization_id is null or p_new_limit is null or p_new_limit not between 5 and 100 then
    return pg_catalog.jsonb_build_object('status', 'invalid');
  end if;

  select educator_seat_limit into current_limit from public.organizations
    where id = p_organization_id for update;
  if not found then return pg_catalog.jsonb_build_object('status', 'not_found'); end if;

  if p_new_limit < current_limit then
    return pg_catalog.jsonb_build_object('status', 'decrease_not_allowed', 'limit', current_limit);
  end if;
  if p_new_limit = current_limit then
    return pg_catalog.jsonb_build_object('status', 'unchanged', 'limit', current_limit, 'previous', current_limit);
  end if;

  update public.organizations set educator_seat_limit = p_new_limit where id = p_organization_id;
  insert into public.institutional_seat_limit_changes (organization_id, previous_limit, new_limit, changed_by)
    values (p_organization_id, current_limit, p_new_limit, p_owner);
  return pg_catalog.jsonb_build_object('status', 'updated', 'limit', p_new_limit, 'previous', current_limit);
end;
$$;

revoke all on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.assign_institutional_educator(bigint, text, text),
  public.set_institutional_seat_limit(bigint, text, integer) from public, anon, authenticated;
grant execute on function public.manage_institutional_educator_seat(bigint, text, text, smallint),
  public.assign_institutional_educator(bigint, text, text),
  public.set_institutional_seat_limit(bigint, text, integer) to service_role;

commit;
