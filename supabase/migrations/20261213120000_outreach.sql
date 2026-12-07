-- Divulgação: catálogo de prospects (escolas), conversas do WhatsApp registradas pela extensão e eventos.
-- Escrita e leitura só pelo servidor (service role): painel do proprietário e sincronização da extensão.
-- Nada aqui altera tabelas existentes.

create table if not exists public.outreach_prospects (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^[0-9]{12,15}$'),         -- WhatsApp com DDI, só dígitos
  org text not null check (char_length(org) between 2 and 200),         -- instituição
  name text check (char_length(name) <= 120),                           -- pessoa de contato, se houver
  segment text check (char_length(segment) <= 120),                     -- ex.: faculdade EAD, técnico, preparatório
  city text check (char_length(city) <= 120),
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  site text check (char_length(site) <= 300),
  source_url text check (char_length(source_url) <= 500),              -- onde o WhatsApp foi publicado
  stars smallint not null default 3 check (stars between 1 and 5),     -- potencial de fechar negócio
  rating_reasons text[] not null default '{}',                          -- motivos da nota
  tools text[] not null default '{}',                                   -- ferramentas declaradas (kahoot, mentimeter, wayground...)
  has_portal boolean,                                                   -- tem portal/AVA próprio
  status text not null default 'prospect' check (status in (
    'prospect', 'contatado', 'conversando', 'interessado', 'teste', 'assinou', 'sem_resposta', 'humano', 'nao_quer')),
  email text check (char_length(email) <= 200),
  notes text check (char_length(notes) <= 2000),
  next_step text check (char_length(next_step) <= 300),
  opt_out boolean not null default false,
  follow_ups smallint not null default 0,
  first_contact_at timestamptz,
  last_outgoing_at timestamptz,
  last_incoming_at timestamptz,
  next_follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists outreach_prospects_queue_idx on public.outreach_prospects (status, stars desc, org);
create index if not exists outreach_prospects_follow_up_idx on public.outreach_prospects (next_follow_up_at)
  where next_follow_up_at is not null;

create table if not exists public.outreach_messages (
  id bigint generated always as identity primary key,
  prospect_id uuid not null references public.outreach_prospects(id) on delete restrict,
  wa_message_id text not null check (char_length(wa_message_id) <= 200),
  direction text not null check (direction in ('in', 'out')),
  body text not null check (char_length(body) <= 8000),
  auto boolean not null default false,
  wa_time text check (char_length(wa_time) <= 40),
  recorded_at timestamptz not null default now(),
  unique (prospect_id, wa_message_id)
);

create index if not exists outreach_messages_prospect_idx on public.outreach_messages (prospect_id, id);

create table if not exists public.outreach_events (
  id bigint generated always as identity primary key,
  prospect_id uuid references public.outreach_prospects(id) on delete restrict,
  kind text not null check (kind in ('import', 'status', 'ai_suggestion', 'auto_send', 'manual_send', 'opt_out', 'handoff', 'note', 'edit')),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists outreach_events_prospect_idx on public.outreach_events (prospect_id, created_at desc);

alter table public.outreach_prospects enable row level security;
alter table public.outreach_messages enable row level security;
alter table public.outreach_events enable row level security;

-- Sem políticas: o navegador (anon/authenticated) não lê nem grava. Só o servidor.
revoke all on public.outreach_prospects, public.outreach_messages, public.outreach_events from anon, authenticated;
grant select, insert, update on public.outreach_prospects, public.outreach_messages, public.outreach_events to service_role;
grant usage, select on sequence public.outreach_messages_id_seq, public.outreach_events_id_seq to service_role;
