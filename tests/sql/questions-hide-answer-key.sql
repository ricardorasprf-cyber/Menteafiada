-- Roteiro de QA da etapa 2 do gabarito (20261216120000). Só lê privilégios; não grava dados.
-- Rode depois de aplicar a migração. Todas as linhas devem sair com ok = true.
with expected(role_name, column_name, allowed) as (
  values
    ('anon', 'id', true), ('anon', 'quiz_id', true), ('anon', 'image_url', true),
    ('anon', 'question_text', false), ('anon', 'options', false), ('anon', 'correct_option', false),
    ('anon', 'time_seconds', false), ('anon', 'question_order', false),
    ('authenticated', 'id', true), ('authenticated', 'quiz_id', true), ('authenticated', 'image_url', true),
    ('authenticated', 'question_text', false), ('authenticated', 'options', false), ('authenticated', 'correct_option', false),
    ('authenticated', 'time_seconds', false), ('authenticated', 'question_order', false),
    ('service_role', 'correct_option', true), ('service_role', 'options', true)
)
select role_name, column_name, allowed,
  has_column_privilege(role_name, 'public.questions', column_name, 'select') as actual,
  has_column_privilege(role_name, 'public.questions', column_name, 'select') = allowed as ok
from expected
union all
select r, '(tabela inteira)', false, has_table_privilege(r, 'public.questions', 'select'),
  not has_table_privilege(r, 'public.questions', 'select')
from unnest(array['anon', 'authenticated']) as r
union all
select 'anon', '(gravação)', false,
  has_table_privilege('anon', 'public.questions', 'insert, update, delete'),
  not has_table_privilege('anon', 'public.questions', 'insert, update, delete')
order by ok, role_name, column_name;
