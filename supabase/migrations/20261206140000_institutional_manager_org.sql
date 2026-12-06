begin;

-- A escola é criada pelo servidor na primeira compra do Institucional: um gestor, uma escola.
create unique index if not exists organizations_one_per_manager
  on public.organizations (manager_id) where manager_id is not null;
alter table public.organizations
  add constraint organizations_name_length check (char_length(btrim(name)) between 2 and 120) not valid;
revoke insert, update, delete, truncate on public.organizations from public, anon, authenticated;
grant select, insert, update (name) on public.organizations to service_role;

commit;
