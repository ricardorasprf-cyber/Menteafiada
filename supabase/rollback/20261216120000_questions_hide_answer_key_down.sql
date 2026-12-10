-- Desfaz 20261216120000_questions_hide_answer_key.sql: devolve a leitura de todas as colunas de
-- public.questions à chave pública (volta a expor o gabarito). Use só se a etapa 2 quebrar algo.
begin;
revoke select (id, quiz_id, image_url) on public.questions from anon, authenticated;
grant select on public.questions to anon, authenticated;
commit;
