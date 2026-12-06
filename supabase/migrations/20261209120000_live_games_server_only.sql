-- Partidas ao vivo passam a ser gravadas só pelo servidor (/api/game/live, service role).
-- A leitura continua aberta: as telas e o tempo real (postgres_changes) dependem dela.
begin;

-- Salas: sai a criação, alteração e exclusão pelo navegador.
drop policy if exists "Criacao de sessoes" on public.game_sessions;
drop policy if exists "Gerenciamento de sessao" on public.game_sessions;
drop policy if exists "Exclusao de sessao" on public.game_sessions;

-- Jogadores: sai a entrada e a alteração de pontuação pelo navegador.
drop policy if exists "Inserção pública de jogadores" on public.game_players;
drop policy if exists "Atualização pública de jogadores" on public.game_players;

-- Respostas: liga a RLS (estava desligada) e mantém só a leitura.
alter table public.player_answers enable row level security;
drop policy if exists "Leitura de respostas" on public.player_answers;
create policy "Leitura de respostas" on public.player_answers for select to anon, authenticated using (true);

revoke insert, update, delete, truncate on public.game_sessions, public.game_players, public.player_answers
  from public, anon, authenticated;
grant select on public.game_sessions, public.game_players, public.player_answers to anon, authenticated;
grant select, insert, update, delete on public.game_sessions, public.game_players, public.player_answers to service_role;

-- Funções antigas que gravavam com privilégio do dono a pedido de qualquer visitante.
revoke execute on function public.submit_player_answer(uuid, uuid, uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.purge_legacy_sessions(integer) from public, anon, authenticated;
grant execute on function public.purge_legacy_sessions(integer) to service_role;

commit;
