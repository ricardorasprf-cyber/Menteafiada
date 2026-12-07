-- Roteiro de QA da liberação do Institucional pelo proprietário (20261212120000).
-- Roda numa transação desfeita no final: não deixa dados. Contas fictícias user_qa_*.
begin;
create temp table qa_result (step int, name text, ok boolean, detail text) on commit drop;

do $$
declare
  manager text := 'user_qa_grant_manager';
  teacher text := 'user_qa_grant_teacher';
  outsider text := 'user_qa_grant_outsider';
  res jsonb;
  first_until timestamptz;
  school bigint;
  seat_status text;
  step int := 0;
  procedure_ok boolean;
begin
  -- 1. Primeira liberação cria a escola e grava +1 mês.
  res := public.grant_institutional_access(manager, 'Gestor QA', 'gestor.qa+clerk_test@example.com', 'Escola  Assis QA', 'grant');
  first_until := (res->>'access_until')::timestamptz;
  school := (res->>'organization_id')::bigint;
  insert into qa_result values (1, 'liberação cria escola', res->>'status' = 'granted'
    and exists (select 1 from public.organizations where id = school and manager_id = manager and name = 'Escola Assis QA')
    and first_until between now() + interval '27 days' and now() + interval '32 days', res::text);

  -- 2. Repetir a liberação não soma outro mês (duplo clique).
  res := public.grant_institutional_access(manager, 'Gestor QA', 'x', 'Outro nome', 'grant');
  insert into qa_result values (2, 'liberação repetida não soma', res->>'status' = 'already_active'
    and (select count(*) from public.pix_charges where clerk_id = manager) = 1, res::text);

  -- 3. Renovar soma 1 mês ao fim da vigência.
  res := public.grant_institutional_access(manager, 'Gestor QA', 'x', null, 'renew');
  insert into qa_result values (3, 'renovação empilha', res->>'status' = 'granted'
    and (res->>'access_until')::timestamptz > first_until + interval '27 days', res::text);

  -- 4. Sem receita: nenhuma payment_transactions.
  insert into qa_result values (4, 'sem receita', not exists (select 1 from public.payment_transactions where clerk_id = manager), '');

  -- 5. Gestor convida e professor aceita (RPCs existentes aceitam a liberação como vigência).
  seat_status := public.manage_institutional_educator_seat(school, manager, 'prof.qa+clerk_test@example.com', null);
  insert into qa_result values (5, 'convite aceito pela vigência', seat_status = 'invited', seat_status);
  seat_status := public.accept_institutional_educator_seat(school, 'prof.qa+clerk_test@example.com', teacher);
  insert into qa_result values (6, 'professor aceita', seat_status = 'accepted', seat_status);

  -- 7. Professor com vaga não pode virar gestor de outra escola.
  res := public.grant_institutional_access(teacher, 'Prof QA', 'x', 'Escola do Prof', 'grant');
  insert into qa_result values (7, 'bloqueio outra escola', res->>'status' = 'other_school', res::text);

  -- 8. Conta com outro plano pago vigente é recusada.
  insert into public.pix_charges (clerk_id, payer_name, payer_email, amount, pending, access_until, plan_id, billing_cycle)
    values (outsider, 'Fora QA', 'fora.qa+clerk_test@example.com', 10, false, now() + interval '10 days', 'creator_pro', 'monthly');
  res := public.grant_institutional_access(outsider, 'Fora QA', 'x', 'Escola Fora', 'grant');
  insert into qa_result values (8, 'bloqueio outro plano', res->>'status' = 'other_plan'
    and not exists (select 1 from public.organizations where manager_id = outsider), res::text);

  -- 9. Valor 0 só é aceito na liberação.
  begin
    insert into public.pix_charges (clerk_id, payer_name, payer_email, amount) values ('user_qa_zero', 'z', 'z', 0);
    procedure_ok := false;
  exception when check_violation then procedure_ok := true;
  end;
  insert into qa_result values (9, 'Pix de valor 0 recusado', procedure_ok, '');

  -- 10. Vencimento: com a data no passado, a escola fica inativa para convites.
  update public.pix_charges set access_until = now() - interval '1 minute' where clerk_id = manager;
  seat_status := public.manage_institutional_educator_seat(school, manager, 'outro.qa+clerk_test@example.com', null);
  insert into qa_result values (10, 'vencida bloqueia convites', seat_status = 'inactive', seat_status);
  insert into qa_result values (11, 'vencida sem vigência do gestor', not exists (
    select 1 from public.pix_charges where clerk_id = manager and access_until > now()), '');

  -- 12. Nova liberação depois de vencida volta a valer e reaproveita a escola.
  res := public.grant_institutional_access(manager, 'Gestor QA', 'x', 'Nome ignorado', 'grant');
  insert into qa_result values (12, 'reliberação reaproveita escola', res->>'status' = 'granted'
    and (res->>'organization_id')::bigint = school
    and (select count(*) from public.organizations where manager_id = manager) = 1, res::text);

  -- 13. Encerrar corta só a liberação manual.
  res := public.grant_institutional_access(manager, null, null, null, 'end');
  insert into qa_result values (13, 'encerrar', res->>'status' = 'ended' and not exists (
    select 1 from public.pix_charges where clerk_id = manager and access_until > now()), res::text);
  res := public.grant_institutional_access(manager, null, null, null, 'end');
  insert into qa_result values (14, 'encerrar de novo', res->>'status' = 'not_active', res::text);

  -- 15. Ação inválida.
  res := public.grant_institutional_access(manager, null, null, null, 'delete');
  insert into qa_result values (15, 'ação inválida', res->>'status' = 'invalid', res::text);
end
$$;

select step, name, ok, detail from qa_result order by step;
rollback;
