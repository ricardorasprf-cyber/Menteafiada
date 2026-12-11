-- Roteiro de QA do limite de vagas por instituição (20261218120000).
-- Roda numa transação desfeita no final: não deixa dados. Contas fictícias user_qa_limit_*.
-- Resultado esperado: todas as linhas com ok = true.
begin;
create temp table qa_result (step int, name text, ok boolean, detail text) on commit drop;

do $$
declare
  owner_id text := 'user_qa_limit_owner';
  not_owner text := 'user_qa_limit_not_owner';
  manager_a text := 'user_qa_limit_manager_a';
  manager_b text := 'user_qa_limit_manager_b';
  manager_c text := 'user_qa_limit_manager_c';
  educator text := 'user_qa_limit_educator';
  school_a bigint;
  school_b bigint;
  school_c bigint;
  res jsonb;
  status text;
  statuses text[];
  seat smallint;
  failed boolean;
  i int;
begin
  -- 1. Escolas existentes continuam com 5 vagas.
  insert into qa_result values (1, 'escolas existentes com limite 5',
    not exists (select 1 from public.organizations where educator_seat_limit <> 5),
    (select count(*) from public.organizations)::text || ' escolas');

  insert into public.profiles (clerk_id, role, email, name) values
    (owner_id, 'owner', 'qa-limit-owner+clerk_test@example.com', 'Proprietário QA'),
    (not_owner, 'manager', 'qa-limit-not-owner+clerk_test@example.com', 'Não proprietário QA');
  school_a := (public.grant_institutional_access(manager_a, 'Gestor A', 'qa-limit-a+clerk_test@example.com', 'Escola Ampliada QA', 'grant')->>'organization_id')::bigint;
  school_b := (public.grant_institutional_access(manager_b, 'Gestor B', 'qa-limit-b+clerk_test@example.com', 'Escola Padrão QA', 'grant')->>'organization_id')::bigint;
  school_c := (public.grant_institutional_access(manager_c, 'Gestor C', 'qa-limit-c+clerk_test@example.com', 'Escola Vencida QA', 'grant')->>'organization_id')::bigint;

  -- 2. Escola nova nasce com 5.
  insert into qa_result values (2, 'escola nova nasce com 5',
    (select educator_seat_limit from public.organizations where id = school_a) = 5, school_a::text);

  -- 3. Não proprietário não altera (papel no banco diferente de owner, ou conta sem perfil).
  res := public.set_institutional_seat_limit(school_a, not_owner, 6);
  status := public.set_institutional_seat_limit(school_a, 'user_qa_limit_sem_perfil', 6)->>'status';
  insert into qa_result values (3, 'não proprietário recebe forbidden', res->>'status' = 'forbidden' and status = 'forbidden'
    and (select educator_seat_limit from public.organizations where id = school_a) = 5, res::text || ' / ' || status);

  -- 4. Proprietário amplia a escola A para 6 e a mudança fica no histórico.
  res := public.set_institutional_seat_limit(school_a, owner_id, 6);
  insert into qa_result values (4, 'proprietário amplia para 6', res->>'status' = 'updated'
    and (res->>'limit')::int = 6 and (res->>'previous')::int = 5
    and (select educator_seat_limit from public.organizations where id = school_a) = 6
    and (select count(*) from public.institutional_seat_limit_changes
         where organization_id = school_a and previous_limit = 5 and new_limit = 6 and changed_by = owner_id) = 1, res::text);

  -- 5. O limite só aumenta; valores fora de 5 a 100 e escola inexistente são recusados.
  statuses := array[
    public.set_institutional_seat_limit(school_a, owner_id, 6)->>'status',
    public.set_institutional_seat_limit(school_a, owner_id, 5)->>'status',
    public.set_institutional_seat_limit(school_a, owner_id, 4)->>'status',
    public.set_institutional_seat_limit(school_a, owner_id, 101)->>'status',
    public.set_institutional_seat_limit(school_a, owner_id, null)->>'status',
    public.set_institutional_seat_limit(-1, owner_id, 10)->>'status'];
  insert into qa_result values (5, 'repetir, diminuir, fora da faixa e inexistente',
    statuses = array['unchanged', 'decrease_not_allowed', 'invalid', 'invalid', 'invalid', 'not_found']
    and (select educator_seat_limit from public.organizations where id = school_a) = 6
    and (select count(*) from public.institutional_seat_limit_changes where organization_id = school_a) = 1, statuses::text);

  -- 6. Escola ampliada: a 6ª vaga é aceita (convite pendente) e a 7ª fica cheia.
  statuses := '{}';
  for i in 1..7 loop
    statuses := statuses || public.manage_institutional_educator_seat(school_a, manager_a, 'qa-limit-a' || i || '+clerk_test@example.com', null);
  end loop;
  select seat_number into seat from public.institutional_educator_seats
    where organization_id = school_a and invitation_email = 'qa-limit-a6+clerk_test@example.com';
  insert into qa_result values (6, 'escola ampliada: 6ª vaga aceita, 7ª cheia',
    statuses = array['invited', 'invited', 'invited', 'invited', 'invited', 'invited', 'full'] and seat = 6, statuses::text);

  -- 7. Outra escola continua com 5: convites pendentes reservam vaga e o 6º fica cheio.
  statuses := '{}';
  for i in 1..6 loop
    statuses := statuses || public.manage_institutional_educator_seat(school_b, manager_b, 'qa-limit-b' || i || '+clerk_test@example.com', null);
  end loop;
  insert into qa_result values (7, 'escola padrão: 5 pendentes reservam vaga, 6º cheio',
    statuses = array['invited', 'invited', 'invited', 'invited', 'invited', 'full']
    and (select educator_seat_limit from public.organizations where id = school_b) = 5, statuses::text);

  -- 8. Gravação direta acima do limite é recusada pelo gatilho (A: vaga 7; B: vaga 6).
  failed := false;
  begin
    insert into public.institutional_educator_seats (organization_id, seat_number, invitation_email)
      values (school_a, 7, 'qa-limit-direta-a+clerk_test@example.com');
  exception when sqlstate 'ISL01' then failed := true;
  end;
  begin
    insert into public.institutional_educator_seats (organization_id, seat_number, invitation_email)
      values (school_b, 6, 'qa-limit-direta-b+clerk_test@example.com');
    failed := false;
  exception when sqlstate 'ISL01' then null;
  end;
  insert into qa_result values (8, 'gatilho recusa vaga acima do limite', failed, null);

  -- 9. Revogar uma vaga e convidar de novo reaproveita o número.
  status := public.manage_institutional_educator_seat(school_a, manager_a, null, 3::smallint);
  status := status || '/' || public.manage_institutional_educator_seat(school_a, manager_a, 'qa-limit-a8+clerk_test@example.com', null);
  insert into qa_result values (9, 'revogar e convidar reaproveita a vaga', status = 'revoked/invited'
    and exists (select 1 from public.institutional_educator_seats
      where organization_id = school_a and seat_number = 3 and invitation_email = 'qa-limit-a8+clerk_test@example.com'), status);

  -- 10. Aceite na 6ª vaga da escola ampliada; o gestor não aceita vaga da própria escola.
  status := public.accept_institutional_educator_seat(school_a, 'qa-limit-a6+clerk_test@example.com', educator);
  status := status || '/' || public.accept_institutional_educator_seat(school_a, 'qa-limit-a1+clerk_test@example.com', manager_a);
  insert into qa_result values (10, 'educador aceita a 6ª vaga; gestor recusado', status = 'accepted/forbidden'
    and exists (select 1 from public.institutional_educator_seats
      where organization_id = school_a and seat_number = 6 and educator_clerk_id = educator), status);

  -- 11. Plano vencido: novo convite e aceite de convite antigo recebem inactive.
  status := public.manage_institutional_educator_seat(school_c, manager_c, 'qa-limit-c1+clerk_test@example.com', null);
  update public.pix_charges set access_until = now() - interval '1 day'
    where clerk_id = manager_c and organization_id = school_c;
  status := status || '/' || public.manage_institutional_educator_seat(school_c, manager_c, 'qa-limit-c2+clerk_test@example.com', null);
  status := status || '/' || public.accept_institutional_educator_seat(school_c, 'qa-limit-c1+clerk_test@example.com', 'user_qa_limit_educator_c');
  insert into qa_result values (11, 'plano vencido: convite e aceite inativos', status = 'invited/inactive/inactive', status);

  -- 12. Renovação mantém o limite ampliado.
  res := public.grant_institutional_access(manager_a, 'Gestor A', 'qa-limit-a+clerk_test@example.com', 'Escola Ampliada QA', 'renew');
  insert into qa_result values (12, 'renovação mantém o limite', res->>'status' = 'granted'
    and (select educator_seat_limit from public.organizations where id = school_a) = 6, res::text);

  -- 13. Atribuição direta (legado): recusa o próprio gestor e respeita o limite.
  insert into public.profiles (clerk_id, org_id, email, name)
    values ('user_qa_limit_member_b', school_b, 'qa-limit-member-b+clerk_test@example.com', 'Membro B');
  status := public.assign_institutional_educator(school_a, manager_a, manager_a);
  status := status || '/' || public.assign_institutional_educator(school_b, manager_b, 'user_qa_limit_member_b');
  insert into qa_result values (13, 'atribuição direta: gestor recusado, escola cheia', status = 'self_assign/full', status);

  -- 14. Permissões: funções só para service_role; o servidor não grava o limite direto.
  insert into qa_result values (14, 'permissões',
    not has_function_privilege('anon', 'public.set_institutional_seat_limit(bigint, text, integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.set_institutional_seat_limit(bigint, text, integer)', 'execute')
    and has_function_privilege('service_role', 'public.set_institutional_seat_limit(bigint, text, integer)', 'execute')
    and not has_function_privilege('anon', 'public.manage_institutional_educator_seat(bigint, text, text, smallint)', 'execute')
    and not has_table_privilege('anon', 'public.institutional_seat_limit_changes', 'select')
    and not has_table_privilege('authenticated', 'public.institutional_seat_limit_changes', 'select')
    and not has_column_privilege('service_role', 'public.organizations', 'educator_seat_limit', 'update')
    and not has_column_privilege('service_role', 'public.organizations', 'educator_seat_limit', 'insert')
    and has_column_privilege('service_role', 'public.organizations', 'name', 'insert')
    and has_column_privilege('service_role', 'public.organizations', 'manager_id', 'insert')
    and has_column_privilege('service_role', 'public.organizations', 'name', 'update')
    and not has_column_privilege('service_role', 'public.organizations', 'manager_id', 'update')
    and has_column_privilege('service_role', 'public.organizations', 'educator_seat_limit', 'select'), null);
end
$$;

select step, name, ok, detail from qa_result order by step;
rollback;
