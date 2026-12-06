-- Reversão de emergência de 20261206120000_profiles_server_only.sql.
-- Restaura as políticas e privilégios observados em produção em 05/12/2026.
-- ATENÇÃO: reabre a tabela para os papéis do navegador. Use apenas se o
-- código publicado ainda depender do acesso direto e corrija em seguida.
begin;

grant select, insert, update, delete on public.profiles to anon, authenticated;
create policy "Permissao total profiles" on public.profiles
  for all to anon, authenticated, service_role using (true) with check (true);
create policy "Permitir atualizacao de perfil" on public.profiles
  for update to anon, authenticated, service_role using (true) with check (true);
create policy "Permitir criacao de perfil" on public.profiles
  for insert to anon, authenticated, service_role with check (true);
create policy "Permitir leitura de perfil" on public.profiles
  for select to anon, authenticated, service_role using (true);
create policy "Leitura de perfis" on public.profiles for select using (true);
create policy "Users can read own profile" on public.profiles
  for select to anon, authenticated using (true);
create policy "Edicao de proprio perfil" on public.profiles for update
  using (clerk_id = (auth.uid())::text)
  with check ((clerk_id = (auth.uid())::text) and (role = (
    select profiles_1.role from public.profiles profiles_1
    where profiles_1.clerk_id = (auth.uid())::text)));

commit;
