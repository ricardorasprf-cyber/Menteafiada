-- Desfaz 20261208120000_arena_room_participation.
begin;
drop function if exists public.join_arena_room(text, text, text, text);
drop function if exists public.record_arena_answer(uuid, uuid, uuid, text, text, integer);
drop function if exists public.finish_arena_room(uuid);
grant execute on function public.submit_game_answer_secure(uuid, uuid, uuid, text, boolean, integer) to anon, authenticated;
drop policy if exists arena_player_insert_server_only on public.game_players;
drop policy if exists arena_player_update_server_only on public.game_players;
drop policy if exists arena_player_delete_server_only on public.game_players;
drop policy if exists arena_room_update_server_only on public.game_rooms;
drop policy if exists arena_room_delete_server_only on public.game_rooms;
drop table if exists public.arena_guest_credentials;
drop index if exists public.game_players_arena_clerk_uidx;
drop index if exists public.game_players_arena_score_idx;
delete from public.game_players where room_id is not null;
alter table public.game_players drop constraint if exists game_players_single_context;
alter table public.game_players drop column if exists room_id;
commit;
