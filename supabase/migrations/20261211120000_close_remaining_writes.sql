-- Fecha as últimas tabelas que aceitavam gravação pela chave pública.
-- Todas são gravadas só pelo servidor (service role); a leitura continua como antes.
begin;

-- Ranking mensal da Arena: qualquer um podia alterar a pontuação (e ganhar o prêmio do mês).
drop policy if exists "Acesso ao ranking mensal" on public.arena_monthly_rankings;
drop policy if exists "Leitura do ranking mensal" on public.arena_monthly_rankings;
create policy "Leitura do ranking mensal" on public.arena_monthly_rankings for select to anon, authenticated using (true);

-- Ranking geral antigo da Arena (sem uso no código).
drop policy if exists "Acesso público ao ranking da Arena" on public.arena_user_rankings;
drop policy if exists "Leitura do ranking da Arena" on public.arena_user_rankings;
create policy "Leitura do ranking da Arena" on public.arena_user_rankings for select to anon, authenticated using (true);

-- Mensagens da Arena: o chat usa broadcast; ninguém grava na tabela.
drop policy if exists "Permitir envio de mensagens" on public.arena_messages;

-- Salas da Arena: só o servidor cria e avança.
drop policy if exists "Atualização de salas pela aplicação" on public.game_rooms;

-- Banco de conhecimento: sem gravação pelo navegador.
drop policy if exists "Criadores podem inserir itens no knowledge_bank" on public.knowledge_bank;

revoke insert, update, delete, truncate on
  public.arena_messages, public.arena_monthly_rankings, public.arena_user_rankings, public.game_rooms,
  public.knowledge_bank, public.arena_participants_history, public.arena_rewards, public.arena_seasons,
  public.game_answers, public.plans, public.site_global_metrics, public.site_visits_log, public.user_visit_counts
  from public, anon, authenticated;
grant select, insert, update, delete on
  public.arena_messages, public.arena_monthly_rankings, public.arena_user_rankings, public.game_rooms,
  public.knowledge_bank, public.arena_participants_history, public.arena_rewards, public.arena_seasons,
  public.game_answers, public.plans, public.site_global_metrics, public.site_visits_log, public.user_visit_counts
  to service_role;

commit;
