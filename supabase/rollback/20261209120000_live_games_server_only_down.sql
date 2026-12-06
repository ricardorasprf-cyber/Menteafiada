-- Desfaz 20261209120000_live_games_server_only: devolve a gravação pelo navegador (estado anterior).
begin;
grant execute on function public.submit_player_answer(uuid, uuid, uuid, integer, integer) to public, anon, authenticated;
grant execute on function public.purge_legacy_sessions(integer) to public, anon, authenticated;

drop policy if exists "Leitura de respostas" on public.player_answers;
alter table public.player_answers disable row level security;

grant select, insert, update, delete on public.game_sessions, public.game_players, public.player_answers to anon, authenticated;

create policy "Criacao de sessoes" on public.game_sessions for insert to public with check (true);
create policy "Gerenciamento de sessao" on public.game_sessions for update to public using (true) with check (true);
create policy "Exclusao de sessao" on public.game_sessions for delete to public using (true);
create policy "Inserção pública de jogadores" on public.game_players for insert to public with check (true);
create policy "Atualização pública de jogadores" on public.game_players for update to public using (true);
commit;
