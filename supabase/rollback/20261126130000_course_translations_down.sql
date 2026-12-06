-- Desfaz 20261126130000_course_translations: remove as traduções e devolve o acesso aberto anterior.
begin;
drop table if exists public.course_translations;
drop policy if exists "Leitura de cursos" on public.courses;
drop policy if exists "Leitura de aulas" on public.course_lessons;
create policy "Acesso geral courses" on public.courses for all to public using (true) with check (true);
create policy "Acesso geral course_lessons" on public.course_lessons for all to public using (true) with check (true);
grant select, insert, update, delete on public.courses, public.course_lessons to anon, authenticated;
commit;
