-- Desfaz 20261207120000_arena_rewards. As insígnias concedidas são removidas em cascata.
drop table if exists public.arena_rewards;
delete from public.badges where id = 'arena_champion';
