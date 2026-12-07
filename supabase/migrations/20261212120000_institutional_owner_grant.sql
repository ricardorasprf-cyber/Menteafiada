-- Liberação do Institucional pelo proprietário, sem Pix, por 1 mês (renovável).
-- A liberação é uma linha em pix_charges com source = 'owner_grant', valor 0 e access_until
-- preenchido. Assim, tudo o que já confere a vigência da escola (plano do gestor, vagas dos
-- membros, RPCs de convite e aceite, painel do gestor) passa a valer sem outra mudança, e
-- quando a data vence o gestor e os membros voltam ao plano básico na próxima leitura.
-- Não gera payment_transactions (não é receita) e o estorno de Pix não a alcança (sem order_id).
begin;

alter table public.pix_charges
  add column source text not null default 'pix'
    constraint pix_charges_source_check check (source in ('pix', 'owner_grant'));

-- A checagem antiga "amount > 0" foi criada sem nome explícito: remove pelo conteúdo.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname from pg_catalog.pg_constraint
    where conrelid = 'public.pix_charges'::regclass and contype = 'c'
      and pg_catalog.pg_get_constraintdef(oid) ilike '%amount > %'
  loop
    execute pg_catalog.format('alter table public.pix_charges drop constraint %I', constraint_name);
  end loop;
end
$$;

alter table public.pix_charges
  add constraint pix_charges_amount_check
    check (amount > 0 or (source = 'owner_grant' and amount = 0)),
  add constraint pix_charges_owner_grant_shape
    check (source = 'pix' or (plan_id = 'manager' and order_id is null and not pending and access_until is not null));

-- p_action: 'grant' libera 1 mês (sem efeito se a escola já estiver vigente),
-- 'renew' soma 1 mês ao fim da vigência atual, 'end' encerra só as liberações manuais.
create function public.grant_institutional_access(
  p_manager text, p_payer_name text, p_payer_email text, p_school_name text, p_action text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  school_id bigint;
  current_until timestamptz;
  new_until timestamptz;
  school text := pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(p_school_name, ''), '\s+', ' ', 'g'));
begin
  if coalesce(pg_catalog.btrim(p_manager), '') = '' or coalesce(p_action, '') not in ('grant', 'renew', 'end') then
    return pg_catalog.jsonb_build_object('status', 'invalid');
  end if;
  -- Mesma trava de confirm_pix_charge e guard_pix_plan_switch: serializa Pix e liberação do usuário.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_manager, 1));

  if p_action = 'end' then
    update public.pix_charges set access_until = now()
      where clerk_id = p_manager and source = 'owner_grant' and access_until > now();
    return pg_catalog.jsonb_build_object('status', case when found then 'ended' else 'not_active' end);
  end if;

  -- Quem ocupa vaga em outra escola não pode virar gestor (manteria duas licenças).
  if exists (select 1 from public.institutional_educator_seats where educator_clerk_id = p_manager) then
    return pg_catalog.jsonb_build_object('status', 'other_school');
  end if;
  -- Outro plano pago vigente (Aluno Pro, Educador Pro): o mesmo bloqueio do Pix (PXP01).
  if exists (
    select 1 from public.pix_charges
    where clerk_id = p_manager and plan_id <> 'manager' and access_until > now()
  ) then
    return pg_catalog.jsonb_build_object('status', 'other_plan');
  end if;

  select id into school_id from public.organizations where manager_id = p_manager for update;
  if not found then
    if pg_catalog.char_length(school) not between 2 and 120 then
      return pg_catalog.jsonb_build_object('status', 'invalid_name');
    end if;
    insert into public.organizations (name, manager_id) values (school, p_manager)
      returning id into school_id;
  end if;

  select max(access_until) into current_until from public.pix_charges
    where clerk_id = p_manager and plan_id = 'manager' and organization_id = school_id;
  if p_action = 'grant' and current_until > now() then
    return pg_catalog.jsonb_build_object(
      'status', 'already_active', 'access_until', current_until, 'organization_id', school_id);
  end if;

  new_until := greatest(now(), current_until) + interval '1 month';
  insert into public.pix_charges (
    clerk_id, payer_name, payer_email, amount, pending, access_until,
    plan_id, billing_cycle, organization_id, source
  ) values (
    p_manager,
    coalesce(nullif(pg_catalog.btrim(p_payer_name), ''), 'Gestor'),
    coalesce(nullif(pg_catalog.btrim(p_payer_email), ''), 'sem-email'),
    0, false, new_until, 'manager', 'monthly', school_id, 'owner_grant'
  );
  return pg_catalog.jsonb_build_object(
    'status', 'granted', 'access_until', new_until, 'organization_id', school_id);
end;
$$;

revoke all on function public.grant_institutional_access(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.grant_institutional_access(text, text, text, text, text) to service_role;

commit;
