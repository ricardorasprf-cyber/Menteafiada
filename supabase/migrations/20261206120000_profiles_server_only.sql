-- Restringe a tabela profiles ao servidor (service_role).
-- PRÉ-REQUISITO: o código que move os acessos do navegador para /api/profile,
-- /api/admin/profiles e para as ações de servidor precisa estar publicado em
-- produção ANTES desta migração. Sem isso, configurações, completar perfil,
-- menu do usuário e painel do proprietário deixam de funcionar.
-- Reversão: supabase/rollback/20261206120000_profiles_server_only_down.sql
begin;

drop policy if exists "Permissao total profiles" on public.profiles;
drop policy if exists "Permitir atualizacao de perfil" on public.profiles;
drop policy if exists "Permitir criacao de perfil" on public.profiles;
drop policy if exists "Permitir leitura de perfil" on public.profiles;
drop policy if exists "Leitura de perfis" on public.profiles;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Edicao de proprio perfil" on public.profiles;

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update, delete on public.profiles to service_role;

commit;
