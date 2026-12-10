-- Arena de Questões (treino por tema).
-- 1. Comentário opcional de cada questão, mostrado depois da resposta. A chave pública não lê
--    esta coluna: desde 20261216120000 anon e authenticated só leem id, quiz_id e image_url.
-- 2. Respostas do treino, gravadas e lidas só pelo servidor (service_role): estatísticas por
--    tema, questões novas e revisão de erros, e o limite diário do Explorador.
-- Reversão: supabase/rollback/20261217120000_practice_arena_down.sql
begin;

alter table public.questions
  add column if not exists explanation text check (explanation is null or char_length(explanation) <= 2000);

create table if not exists public.practice_answers (
  id bigint generated always as identity primary key,
  clerk_id text not null check (clerk_id ~ '^user_[A-Za-z0-9]+$'),
  question_id uuid not null references public.questions(id) on delete cascade,
  category text not null check (char_length(category) between 1 and 120),
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);

create index if not exists practice_answers_user_time_idx on public.practice_answers (clerk_id, answered_at desc);
create index if not exists practice_answers_user_question_idx on public.practice_answers (clerk_id, question_id, answered_at desc);

alter table public.practice_answers enable row level security;
-- Sem políticas: o navegador não lê nem grava.
revoke all on public.practice_answers from public, anon, authenticated;
grant select, insert on public.practice_answers to service_role;
grant usage, select on sequence public.practice_answers_id_seq to service_role;

commit;
