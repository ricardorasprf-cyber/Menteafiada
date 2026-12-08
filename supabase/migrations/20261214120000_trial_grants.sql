-- Teste de 15 dias do Educador Pro, liberado pelo proprietário a partir da Divulgação.
-- Um contato marcado como "Teste liberado" (outreach_prospects.status = 'teste') gera um pedido
-- pendente; o acesso só passa a valer quando o proprietário aprova no painel, para uma conta do Clerk.
-- O plano vem da vigência (access_until): quando vence, a conta volta ao plano anterior sozinha.
-- messages_sent guarda quando cada mensagem de acompanhamento foi enviada pelo WhatsApp (extensão).
begin;

create table if not exists public.trial_grants (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid unique references public.outreach_prospects(id) on delete restrict,
  clerk_id text check (clerk_id is null or clerk_id ~ '^user_[A-Za-z0-9]+$'),
  email text check (char_length(email) <= 200),
  plan_id text not null default 'creator_pro' check (plan_id = 'creator_pro'),
  days smallint not null default 15 check (days between 1 and 60),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text check (char_length(decided_by) <= 100),
  access_until timestamptz,
  messages_sent jsonb not null default '{}'::jsonb,
  constraint trial_grants_approved_shape
    check (status <> 'approved' or (clerk_id is not null and access_until is not null and decided_at is not null))
);

create index if not exists trial_grants_access_idx on public.trial_grants (clerk_id, access_until desc)
  where status = 'approved';
create index if not exists trial_grants_pending_idx on public.trial_grants (requested_at)
  where status = 'pending';

alter table public.trial_grants enable row level security;
revoke all on public.trial_grants from public, anon, authenticated;
grant select, insert, update on public.trial_grants to service_role;

-- Histórico da Divulgação: aprovação e recusa do teste.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname from pg_catalog.pg_constraint
    where conrelid = 'public.outreach_events'::regclass and contype = 'c'
      and pg_catalog.pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute pg_catalog.format('alter table public.outreach_events drop constraint %I', constraint_name);
  end loop;
end
$$;

alter table public.outreach_events
  add constraint outreach_events_kind_check check (kind in (
    'import', 'status', 'ai_suggestion', 'auto_send', 'manual_send', 'opt_out', 'handoff', 'note', 'edit',
    'trial_approved', 'trial_rejected', 'trial_message'));

commit;
