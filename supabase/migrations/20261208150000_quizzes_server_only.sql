-- Quizzes e questões passam a ser gravados só pelo servidor (/api/quizzes, service role).
-- A leitura continua aberta, como antes, para as telas e a Arena.
begin;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;

revoke insert, update, delete, truncate on public.quizzes, public.questions from public, anon, authenticated;
grant select on public.quizzes, public.questions to anon, authenticated;
grant select, insert, update, delete on public.quizzes, public.questions to service_role;

drop policy if exists "Leitura de quizzes" on public.quizzes;
create policy "Leitura de quizzes" on public.quizzes for select to anon, authenticated using (true);
drop policy if exists "Leitura de questões" on public.questions;
create policy "Leitura de questões" on public.questions for select to anon, authenticated using (true);
commit;
