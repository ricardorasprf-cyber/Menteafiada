-- Execute em um banco descartável de QA com a migração aplicada.
begin;
set local role service_role;

do $$
declare
  v_pin text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_pin_other text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_quiz uuid;
  v_question uuid;
  v_room uuid;
  v_other_room uuid;
  v_player uuid;
  v_other_player uuid;
  v_live_session uuid;
  v_live_player uuid;
  v_hash text := repeat('a', 64);
  v_other_hash text := repeat('b', 64);
  v_result jsonb;
  v_points integer;
begin
  insert into public.quizzes (title) values ('Arena QA') returning id into v_quiz;
  insert into public.questions (quiz_id, question_text, options, correct_option, question_order)
    values (v_quiz, 'Pergunta sintética', '["A","B"]', 1, 1) returning id into v_question;
  insert into public.game_rooms (pin, quiz_id, is_arena, status)
    values (v_pin, v_quiz, true, 'waiting') returning id into v_room;
  insert into public.game_rooms (pin, quiz_id, is_arena, status)
    values (v_pin_other, v_quiz, true, 'waiting') returning id into v_other_room;
  insert into public.game_sessions (pin, quiz_id)
    values (v_pin, v_quiz) returning id into v_live_session;
  insert into public.game_players (session_id, player_name, score)
    values (v_live_session, 'Jogador de sessão QA', 10) returning id into v_live_player;

  if has_function_privilege('anon', 'public.record_arena_answer(uuid,uuid,uuid,text,text,integer)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.submit_game_answer_secure(uuid,uuid,uuid,text,boolean,integer)', 'EXECUTE')
     or has_table_privilege('anon', 'public.arena_guest_credentials', 'SELECT') then
    raise exception 'Operação privilegiada acessível a um papel do navegador';
  end if;

  v_result := public.join_arena_room(v_pin, null, 'Convidado QA', v_hash);
  v_player := (v_result #>> '{player,id}')::uuid;
  if v_player is null then raise exception 'Entrada de convidado falhou: %', v_result; end if;
  v_result := public.join_arena_room(v_pin_other, null, 'Outro convidado QA', v_other_hash);
  v_other_player := (v_result #>> '{player,id}')::uuid;
  if v_other_player is null then raise exception 'Segunda entrada falhou: %', v_result; end if;

  update public.game_rooms set status = 'in_progress', question_started_at = clock_timestamp()
    where id in (v_room, v_other_room);
  v_result := public.join_arena_room(v_pin, null, 'Convidado QA', v_hash);
  if (v_result #>> '{player,id}')::uuid is distinct from v_player then
    raise exception 'Reconexão mudou o jogador: %', v_result;
  end if;
  v_result := public.join_arena_room(v_pin, null, 'Convidado tardio', repeat('c', 64));
  if (v_result ->> 'status')::integer is distinct from 409 then
    raise exception 'Entrada tardia não foi bloqueada: %', v_result;
  end if;

  v_result := public.record_arena_answer(v_room, v_player, v_question, null, v_other_hash, 1);
  if (v_result ->> 'status')::integer is distinct from 403 then
    raise exception 'Credencial de outra sala não foi rejeitada: %', v_result;
  end if;
  v_result := public.record_arena_answer(v_room, v_live_player, v_question, null, v_hash, 1);
  if (v_result ->> 'status')::integer is distinct from 403 then
    raise exception 'Jogador de sessão ao vivo foi aceito na Arena: %', v_result;
  end if;
  v_result := public.record_arena_answer(v_room, v_player, gen_random_uuid(), null, v_hash, 1);
  if (v_result ->> 'status')::integer is distinct from 409 then
    raise exception 'Questão fora da rodada foi aceita: %', v_result;
  end if;
  v_result := public.record_arena_answer(v_room, v_player, v_question, null, v_hash, 1);
  v_points := (v_result ->> 'pointsEarned')::integer;
  if (v_result ->> 'accepted')::boolean is distinct from true or coalesce(v_points, 0) < 500 then
    raise exception 'Resposta correta não pontuou: %', v_result;
  end if;
  v_result := public.record_arena_answer(v_room, v_player, v_question, null, v_hash, 0);
  if (v_result ->> 'duplicate')::boolean is distinct from true
     or (v_result ->> 'score')::integer is distinct from v_points then
    raise exception 'Reenvio alterou a pontuação: %', v_result;
  end if;

  update public.game_rooms set question_started_at = clock_timestamp() - interval '61 seconds'
    where id = v_room;
  v_result := public.finish_arena_room(v_room);
  if (v_result ->> 'finished')::boolean is distinct from true then
    raise exception 'Encerramento falhou: %', v_result;
  end if;
  v_result := public.finish_arena_room(v_room);
  if (v_result ->> 'finished')::boolean is distinct from false
     or (select count(*) from public.arena_participants_history where room_id = v_room) <> 1
     or not exists (select from public.arena_participants_history
                    where room_id = v_room and final_rank = 1 and is_podium and score = v_points) then
    raise exception 'Pódio ausente ou duplicado após nova chamada: %', v_result;
  end if;
  v_result := public.record_arena_answer(v_room, v_player, v_question, null, v_hash, null);
  if (v_result ->> 'status')::integer is distinct from 403 then
    raise exception 'Credencial continuou ativa após encerramento: %', v_result;
  end if;
  if not exists (select from public.game_players
                 where id = v_live_player and session_id = v_live_session and room_id is null and score = 10) then
    raise exception 'O encerramento alterou o jogador de sessão ao vivo';
  end if;
end;
$$;

rollback;
