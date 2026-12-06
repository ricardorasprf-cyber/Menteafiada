-- Prêmio automático do campeão mensal da Arena.
-- Um prêmio por temporada (chave = season_code). Escrita apenas pelo servidor (service role).
create table if not exists public.arena_rewards (
  season_code text primary key references public.arena_seasons(season_code),
  clerk_id text not null,
  player_name text,
  monthly_score integer not null default 0,
  plan_id text not null default 'student_pro' check (plan_id = 'student_pro'),
  access_until timestamptz not null,
  awarded_at timestamptz not null default now()
);

create index if not exists arena_rewards_clerk_access_idx
  on public.arena_rewards (clerk_id, access_until desc);

alter table public.arena_rewards enable row level security;

-- Leitura pública (a Arena exibe os campeões, como já faz com o ranking); sem políticas de escrita.
drop policy if exists arena_rewards_public_read on public.arena_rewards;
create policy arena_rewards_public_read on public.arena_rewards
  for select to anon, authenticated using (true);

insert into public.badges (id, title, description, icon, category)
values ('arena_champion', 'Campeão da Arena', 'Conquistou o 1º lugar no ranking mensal da Arena.', '👑', 'geral')
on conflict (id) do nothing;
