-- Conferência da Arena de Questões (20261217120000). Só lê privilégios e estrutura; não grava dados.
-- Rode depois de aplicar a migração. Todas as linhas devem sair com ok = true.
select 'questions.explanation existe' as item,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'questions' and column_name = 'explanation') as ok
union all
select 'anon não lê explanation', not has_column_privilege('anon', 'public.questions', 'explanation', 'select')
union all
select 'authenticated não lê explanation', not has_column_privilege('authenticated', 'public.questions', 'explanation', 'select')
union all
select 'anon continua sem correct_option', not has_column_privilege('anon', 'public.questions', 'correct_option', 'select')
union all
select 'anon continua lendo id', has_column_privilege('anon', 'public.questions', 'id', 'select')
union all
select 'service_role lê explanation', has_column_privilege('service_role', 'public.questions', 'explanation', 'select')
union all
select 'practice_answers com RLS', (select relrowsecurity from pg_class where oid = 'public.practice_answers'::regclass)
union all
select 'anon sem acesso a practice_answers', not has_table_privilege('anon', 'public.practice_answers', 'select, insert, update, delete')
union all
select 'authenticated sem acesso a practice_answers', not has_table_privilege('authenticated', 'public.practice_answers', 'select, insert, update, delete')
union all
select 'service_role lê e grava practice_answers', has_table_privilege('service_role', 'public.practice_answers', 'select') and has_table_privilege('service_role', 'public.practice_answers', 'insert');
