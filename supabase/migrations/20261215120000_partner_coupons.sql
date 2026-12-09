-- Cupons de parceiros (influenciadores): cada parceiro tem um código; quem usa o cupom recebe
-- um teste do Educador Pro (como o teste de 15 dias) e o parceiro recebe um percentual do
-- primeiro pagamento dessa conta. A comissão é calculada pelo servidor a partir de
-- payment_transactions; aqui fica só o registro de quando o proprietário pagou o parceiro.
-- Escrita e leitura só pelo servidor (service role). Nada aqui altera tabelas existentes.
begin;

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  code text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  commission_pct numeric(5,2) not null default 30 check (commission_pct between 0 and 100),
  trial_days smallint not null default 15 check (trial_days between 1 and 60),
  active boolean not null default true,
  platform text check (char_length(platform) <= 40),
  profile_url text check (char_length(profile_url) <= 300),
  contact text check (char_length(contact) <= 200),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Um uso por conta (clerk_id único): o cupom não se acumula nem se repete.
create table if not exists public.partner_redemptions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete restrict,
  clerk_id text not null unique check (clerk_id ~ '^user_[A-Za-z0-9]+$'),
  email text check (char_length(email) <= 200),
  redeemed_at timestamptz not null default now(),
  access_until timestamptz not null,
  commission_paid_at timestamptz,
  commission_paid_amount numeric(10,2) check (commission_paid_amount >= 0),
  commission_paid_by text check (char_length(commission_paid_by) <= 100),
  constraint partner_redemptions_paid_shape
    check ((commission_paid_at is null) = (commission_paid_amount is null))
);

create index if not exists partner_redemptions_partner_idx on public.partner_redemptions (partner_id, redeemed_at desc);
create index if not exists partner_redemptions_access_idx on public.partner_redemptions (clerk_id, access_until desc);

alter table public.partners enable row level security;
alter table public.partner_redemptions enable row level security;
revoke all on public.partners from public, anon, authenticated;
revoke all on public.partner_redemptions from public, anon, authenticated;
grant select, insert, update on public.partners to service_role;
grant select, insert, update on public.partner_redemptions to service_role;

commit;
