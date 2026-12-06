-- Desfaz 20261210120000_progress_server_only: devolve a gravação pelo navegador (estado anterior).
-- A coluna lesson_completions.course_id é mantida: removê-la apagaria o progresso registrado.
begin;
grant select, insert, update, delete
  on public.course_enrollments, public.lesson_completions, public.user_badges, public.system_settings, public.badges
  to anon, authenticated;

drop policy if exists "Leitura de matrículas" on public.course_enrollments;
create policy "Acesso geral course_enrollments" on public.course_enrollments for all to public using (true) with check (true);
create policy "Acesso geral lesson_completions" on public.lesson_completions for all to public using (true) with check (true);
create policy "Permitir registro de aula pelo aluno" on public.lesson_completions for insert to public with check (true);
create policy "Permitir inserção de user_badges pelo próprio aluno" on public.user_badges for insert to public with check (true);
create policy "Gravacao de configuracoes" on public.system_settings for all to public using (true) with check (true);
commit;
