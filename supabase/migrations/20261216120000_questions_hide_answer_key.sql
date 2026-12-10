-- Gabarito, etapa 2: a chave pública deixa de ler o conteúdo das questões.
-- Antes, anon e authenticated liam todas as colunas de public.questions (inclusive correct_option
-- e a ordem certa em options). Desde a etapa 1 (PR #61), aluno, Arena e professor recebem as questões
-- pelas rotas do servidor (service_role). O navegador só precisa de id, quiz_id e image_url:
-- a lista do painel de quizzes embute questions(id, image_url) e as contagens usam id.
-- A política "Leitura de questões" continua; quem limita agora são os privilégios de coluna.
-- Reversão: supabase/rollback/20261216120000_questions_hide_answer_key_down.sql
begin;
revoke select on public.questions from public, anon, authenticated;
grant select (id, quiz_id, image_url) on public.questions to anon, authenticated;
commit;
