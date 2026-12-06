begin;

alter table public.game_players
  add column room_id uuid references public.game_rooms(id) on delete cascade,
  add constraint game_players_single_context check (room_id is null or session_id is null);

create index game_players_arena_score_idx
  on public.game_players (room_id, score desc, id) where room_id is not null;
create unique index game_players_arena_clerk_uidx
  on public.game_players (room_id, clerk_id)
  where room_id is not null and clerk_id is not null;

create table public.arena_guest_credentials (
  player_id uuid primary key references public.game_players(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$')
);
alter table public.arena_guest_credentials enable row level security;
revoke all on public.arena_guest_credentials from public, anon, authenticated;
grant select, insert, delete on public.arena_guest_credentials to service_role;

-- Existing public policies still apply to live sessions.
create policy arena_player_insert_server_only on public.game_players
  as restrictive for insert to anon, authenticated with check (room_id is null);
create policy arena_player_update_server_only on public.game_players
  as restrictive for update to anon, authenticated
  using (room_id is null) with check (room_id is null);
create policy arena_player_delete_server_only on public.game_players
  as restrictive for delete to anon, authenticated using (room_id is null);
create policy arena_room_update_server_only on public.game_rooms
  as restrictive for update to anon, authenticated
  using (is_arena is not true) with check (is_arena is not true);
create policy arena_room_delete_server_only on public.game_rooms
  as restrictive for delete to anon, authenticated using (is_arena is not true);

-- The former RPC accepts client-supplied correctness and points.
revoke execute on function public.submit_game_answer_secure(uuid, uuid, uuid, text, boolean, integer)
  from public, anon, authenticated;

create function public.join_arena_room(
  p_pin text, p_clerk_id text, p_player_name text, p_guest_hash text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_room public.game_rooms%rowtype;
  v_player public.game_players%rowtype;
begin
  select * into v_room from public.game_rooms
    where pin = p_pin and is_arena is true for update;
  if not found then return jsonb_build_object('status', 404, 'error', 'Sala da Arena não encontrada.'); end if;
  if v_room.status is null or v_room.status not in ('waiting', 'in_progress') then
    return jsonb_build_object('status', 409, 'error', 'Esta batalha da Arena já foi finalizada.');
  end if;

  if p_clerk_id is not null then
    select * into v_player from public.game_players
      where room_id = v_room.id and clerk_id = p_clerk_id;
  elsif p_guest_hash is not null then
    select g.* into v_player from public.game_players g
      join public.arena_guest_credentials c on c.player_id = g.id
      where g.room_id = v_room.id and g.clerk_id is null and c.token_hash = p_guest_hash;
  else
    return jsonb_build_object('status', 403, 'error', 'Credencial de participação obrigatória.');
  end if;

  if v_player.id is null then
    if v_room.status <> 'waiting' or clock_timestamp() >= v_room.created_at + interval '5 minutes' then
      return jsonb_build_object('status', 409, 'error', 'A entrada nesta rodada da Arena foi encerrada.');
    end if;
    insert into public.game_players (room_id, clerk_id, player_name)
      values (v_room.id, p_clerk_id, p_player_name) returning * into v_player;
    if p_clerk_id is null then
      insert into public.arena_guest_credentials (player_id, token_hash) values (v_player.id, p_guest_hash);
    end if;
  end if;

  return jsonb_build_object(
    'room', to_jsonb(v_room),
    'player', jsonb_build_object('id', v_player.id, 'player_name', v_player.player_name, 'score', v_player.score)
  );
end;
$$;

create function public.record_arena_answer(
  p_room_id uuid, p_player_id uuid, p_question_id uuid, p_clerk_id text,
  p_guest_hash text, p_selected integer
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_room public.game_rooms%rowtype;
  v_player public.game_players%rowtype;
  v_question public.questions%rowtype;
  v_answer public.game_answers%rowtype;
  v_options jsonb;
  v_elapsed numeric;
  v_correct boolean;
  v_points integer;
  v_score integer;
begin
  select * into v_room from public.game_rooms
    where id = p_room_id and is_arena is true for update;
  if not found then return jsonb_build_object('status', 404, 'error', 'Sala da Arena não encontrada.'); end if;

  select g.* into v_player from public.game_players g
    where g.id = p_player_id and g.room_id = p_room_id and (
      (p_clerk_id is not null and g.clerk_id = p_clerk_id)
      or (p_clerk_id is null and g.clerk_id is null and exists (
        select 1 from public.arena_guest_credentials c
        where c.player_id = g.id and c.token_hash = p_guest_hash
      ))
    );
  if not found then return jsonb_build_object('status', 403, 'error', 'Participação não autorizada nesta sala.'); end if;

  select * into v_answer from public.game_answers
    where room_id = p_room_id and player_id = p_player_id and question_id = p_question_id;
  if found then
    return jsonb_build_object('alreadyAnswered', true, 'accepted', false, 'duplicate', p_selected is not null,
      'selectedOption', v_answer.selected_option, 'pointsEarned', v_answer.points_earned, 'score', v_player.score);
  end if;
  if p_selected is null then
    return jsonb_build_object('alreadyAnswered', false, 'score', v_player.score);
  end if;

  if v_room.status is distinct from 'in_progress' or v_room.question_started_at is null then
    return jsonb_build_object('status', 409, 'error', 'A questão não está aberta.');
  end if;
  v_elapsed := extract(epoch from clock_timestamp() - v_room.question_started_at);
  if v_elapsed >= 60 then
    return jsonb_build_object('status', 409, 'error', 'O prazo para responder esta questão terminou.');
  end if;
  select * into v_question from public.questions
    where quiz_id = v_room.quiz_id order by question_order, id
    limit 1 offset coalesce(v_room.current_question_index, 0);
  if not found or v_question.id <> p_question_id then
    return jsonb_build_object('status', 409, 'error', 'Esta não é a questão ativa.');
  end if;
  v_options := v_question.options;
  if jsonb_typeof(v_options) = 'string' then
    begin
      v_options := (v_options #>> '{}')::jsonb;
    exception when invalid_text_representation then
      v_options := null;
    end;
  end if;
  if v_options ->> 'type' = 'true_false' then
    v_options := v_options -> 'choices';
  end if;
  if jsonb_typeof(v_options) is distinct from 'array' then
    return jsonb_build_object('status', 400, 'error', 'Formato de resposta indisponível nesta rodada.');
  end if;
  if p_selected < 0 or p_selected >= jsonb_array_length(v_options) then
    return jsonb_build_object('status', 400, 'error', 'Alternativa inválida.');
  end if;

  v_correct := (v_question.correct_option = p_selected);
  v_points := case when v_correct then 500 + greatest(0, 15 - floor(greatest(0, v_elapsed))::integer) * 25 else 0 end;
  insert into public.game_answers (room_id, player_id, question_id, selected_option, is_correct, points_earned)
    values (p_room_id, p_player_id, p_question_id, p_selected::text, v_correct, v_points);

  update public.game_players set score = coalesce(score, 0) + v_points,
    correct_answers = coalesce(correct_answers, 0) + case when v_correct then 1 else 0 end
    where id = p_player_id returning score into v_score;
  return jsonb_build_object('alreadyAnswered', true, 'accepted', true, 'duplicate', false,
    'selectedOption', p_selected, 'pointsEarned', v_points, 'score', v_score);
end;
$$;

create function public.finish_arena_room(p_room_id uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_room public.game_rooms%rowtype;
  v_now timestamptz;
  v_quiz_title text;
  v_total_questions integer;
  v_rows integer;
begin
  select * into v_room from public.game_rooms where id = p_room_id and is_arena is true for update;
  if not found or v_room.status is distinct from 'in_progress' or v_room.question_started_at is null then
    return jsonb_build_object('finished', false);
  end if;
  v_now := clock_timestamp();
  select count(*) into v_total_questions from public.questions where quiz_id = v_room.quiz_id;
  if v_now < v_room.question_started_at + interval '60 seconds'
     or coalesce(v_room.current_question_index, 0) + 1 < v_total_questions then
    return jsonb_build_object('finished', false);
  end if;

  select title into v_quiz_title from public.quizzes where id = v_room.quiz_id;
  with ranked as (
    select g.*, row_number() over (order by coalesce(g.score, 0) desc, g.joined_at, g.id)::integer as position
    from public.game_players g where g.room_id = p_room_id
  )
  insert into public.arena_participants_history (
    room_id, pin, quiz_id, quiz_title, player_name, clerk_id, score, final_rank, is_podium, participated_at
  )
  select p_room_id, v_room.pin, v_room.quiz_id, coalesce(v_quiz_title, 'Batalha Oficial'),
    player_name, clerk_id, coalesce(score, 0), position, position <= 3, v_now from ranked;
  get diagnostics v_rows = row_count;

  delete from public.arena_guest_credentials c
    using public.game_players g where g.room_id = p_room_id and c.player_id = g.id;
  update public.game_rooms set status = 'finished' where id = p_room_id;
  return jsonb_build_object('finished', true, 'historyCount', v_rows);
end;
$$;

revoke execute on function public.join_arena_room(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.record_arena_answer(uuid, uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke execute on function public.finish_arena_room(uuid) from public, anon, authenticated;
grant execute on function public.join_arena_room(text, text, text, text) to service_role;
grant execute on function public.record_arena_answer(uuid, uuid, uuid, text, text, integer) to service_role;
grant execute on function public.finish_arena_room(uuid) to service_role;

commit;
