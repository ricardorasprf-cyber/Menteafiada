-- Desfaz 20261208150000_quizzes_server_only: devolve a gravação pelo navegador (estado anterior, sem proteção).
begin;
drop policy if exists "Leitura de quizzes" on public.quizzes;
drop policy if exists "Leitura de questões" on public.questions;
grant select, insert, update, delete on public.quizzes, public.questions to anon, authenticated;
alter table public.questions disable row level security;
alter table public.quizzes disable row level security;
commit;
