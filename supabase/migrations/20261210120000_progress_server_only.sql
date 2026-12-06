-- Progresso nos cursos, conquistas e configurações passam a ser gravados só pelo servidor
-- (/api/courses/progress, /api/badges e /api/game/live). A leitura continua aberta como antes.
begin;

-- As telas gravam e filtram o progresso por curso, mas a coluna não existia: a conclusão de aula falhava.
alter table public.lesson_completions add column if not exists course_id text;
create index if not exists lesson_completions_user_course_idx on public.lesson_completions (user_clerk_id, course_id);

-- Matrículas: a política geral (ALL) vira só leitura.
drop policy if exists "Acesso geral course_enrollments" on public.course_enrollments;
drop policy if exists "Leitura de matrículas" on public.course_enrollments;
create policy "Leitura de matrículas" on public.course_enrollments for select to anon, authenticated using (true);

-- Aulas concluídas: saem a política geral e a de registro pelo aluno; fica a leitura existente.
drop policy if exists "Acesso geral lesson_completions" on public.lesson_completions;
drop policy if exists "Permitir registro de aula pelo aluno" on public.lesson_completions;

-- Conquistas: sai a concessão pelo próprio aluno.
drop policy if exists "Permitir inserção de user_badges pelo próprio aluno" on public.user_badges;

-- Configurações da plataforma: sai a gravação geral; fica a leitura existente.
drop policy if exists "Gravacao de configuracoes" on public.system_settings;

revoke insert, update, delete, truncate
  on public.course_enrollments, public.lesson_completions, public.user_badges, public.system_settings, public.badges
  from public, anon, authenticated;
grant select
  on public.course_enrollments, public.lesson_completions, public.user_badges, public.system_settings, public.badges
  to anon, authenticated;
grant select, insert, update, delete
  on public.course_enrollments, public.lesson_completions, public.user_badges, public.system_settings, public.badges
  to service_role;

commit;
