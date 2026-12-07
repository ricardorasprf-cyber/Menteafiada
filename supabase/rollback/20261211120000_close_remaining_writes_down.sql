-- Desfaz 20261211120000_close_remaining_writes: devolve as políticas e privilégios de gravação anteriores.
begin;
grant insert, update, delete on
  public.arena_messages, public.arena_monthly_rankings, public.arena_user_rankings, public.game_rooms,
  public.knowledge_bank, public.arena_participants_history, public.arena_rewards, public.arena_seasons,
  public.game_answers, public.plans, public.site_global_metrics, public.site_visits_log, public.user_visit_counts
  to anon, authenticated;

drop policy if exists "Leitura do ranking mensal" on public.arena_monthly_rankings;
drop policy if exists "Acesso ao ranking mensal" on public.arena_monthly_rankings;
create policy "Acesso ao ranking mensal" on public.arena_monthly_rankings for all to public using (true) with check (true);
drop policy if exists "Leitura do ranking da Arena" on public.arena_user_rankings;
drop policy if exists "Acesso público ao ranking da Arena" on public.arena_user_rankings;
create policy "Acesso público ao ranking da Arena" on public.arena_user_rankings for all to public using (true) with check (true);
drop policy if exists "Permitir envio de mensagens" on public.arena_messages;
create policy "Permitir envio de mensagens" on public.arena_messages for insert to public with check (true);
drop policy if exists "Atualização de salas pela aplicação" on public.game_rooms;
create policy "Atualização de salas pela aplicação" on public.game_rooms for update to public using (true);
drop policy if exists "Criadores podem inserir itens no knowledge_bank" on public.knowledge_bank;
create policy "Criadores podem inserir itens no knowledge_bank" on public.knowledge_bank for insert to authenticated with check (true);
commit;
