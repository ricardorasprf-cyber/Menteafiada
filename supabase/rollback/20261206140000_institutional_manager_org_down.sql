begin;
alter table public.organizations drop constraint if exists organizations_name_length;
drop index if exists public.organizations_one_per_manager;
commit;
