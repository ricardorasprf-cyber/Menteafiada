-- Desfaz 20261217120000_practice_arena.sql. Apaga o histórico de treino e os comentários
-- das questões: exporte antes o que precisar ser guardado e rode só com aprovação.
begin;
drop table if exists public.practice_answers;
alter table public.questions drop column if exists explanation;
commit;
