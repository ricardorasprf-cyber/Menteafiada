// Motor da Arena: avança as salas pelo relógio, sem depender de agendamentos.
// A sala é criada 5 minutos antes da rodada; a entrada fica aberta até o horário
// oficial (created_at + 5 min), e cada pergunta dura 60 segundos a partir daí.
// Todas as funções são idempotentes: podem ser chamadas por vários jogadores ao mesmo tempo.

export const ARENA_PRE_OPEN_MS = 5 * 60 * 1000;
export const ARENA_QUESTION_MS = 60 * 1000;
export const ARENA_HOURS = [14, 16, 18, 20];

// Horário oficial de início da sala (fim da janela de entrada).
export function arenaStartsAt(room) {
  return new Date(new Date(room.created_at).getTime() + ARENA_PRE_OPEN_MS);
}

export function isArenaEntryOpen(room, now = new Date()) {
  if (!room) return false;
  if (room.status === "finished" || room.status === "FINALIZADO") return false;
  return now < arenaStartsAt(room);
}

// Início da rodada oficial atual (horário de Brasília, UTC-3), se estivermos
// na janela de pré-abertura (XX:55–XX:59) ou nos 2 primeiros minutos da rodada.
export function currentArenaSlotStart(now = new Date()) {
  const br = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const hour = br.getUTCHours();
  const minute = br.getUTCMinutes();
  let slotHour = null;
  if (ARENA_HOURS.includes((hour + 1) % 24) && minute >= 55) slotHour = hour + 1;
  else if (ARENA_HOURS.includes(hour) && minute <= 2) slotHour = hour;
  if (slotHour === null) return null;
  return new Date(
    Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate(), slotHour + 3, 0, 0)
  );
}

async function countQuestions(supabase, quizId) {
  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("quiz_id", quizId);
  return count || 0;
}

async function finishRoom(supabase, room) {
  // Só quem efetivamente muda o status grava o histórico.
  const { data: closed } = await supabase
    .from("game_rooms")
    .update({ status: "finished" })
    .eq("id", room.id)
    .in("status", ["waiting", "in_progress"])
    .select("id");
  if (!closed || closed.length === 0) return false;

  const { data: players } = await supabase
    .from("game_players")
    .select("player_name, clerk_id, score")
    .eq("session_id", room.id)
    .order("score", { ascending: false });

  if (players && players.length > 0) {
    const quizTitle = room.title || "Batalha Oficial";
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from("arena_participants_history").insert(
      players.map((p, idx) => ({
        room_id: room.id,
        pin: room.pin,
        quiz_id: room.quiz_id,
        quiz_title: quizTitle,
        player_name: p.player_name,
        clerk_id: p.clerk_id || null,
        score: p.score || 0,
        final_rank: idx + 1,
        is_podium: idx < 3,
        participated_at: nowIso,
      }))
    );
    if (error) console.error("[Arena] Falha ao gravar histórico:", error.message);
    await addMonthlyScores(supabase, players, arenaStartsAt(room));
  }
  return true;
}

// Ajusta uma sala ao estado que o relógio determina e devolve a sala atualizada.
export async function advanceArenaRoom(supabase, room, now = new Date()) {
  if (!room || !["waiting", "in_progress"].includes(room.status)) return room;

  const startsAt = arenaStartsAt(room);
  if (now < startsAt) return room;

  const total = await countQuestions(supabase, room.quiz_id);
  const elapsed = now.getTime() - startsAt.getTime();
  const idx = Math.floor(elapsed / ARENA_QUESTION_MS);

  if (total === 0 || idx >= total) {
    await finishRoom(supabase, room);
    return { ...room, status: "finished" };
  }

  if (room.status === "in_progress" && Number(room.current_question_index || 0) === idx) {
    return room;
  }

  const questionStartedAt = new Date(startsAt.getTime() + idx * ARENA_QUESTION_MS).toISOString();
  const patch = {
    status: "in_progress",
    current_question_index: idx,
    question_started_at: questionStartedAt,
  };
  await supabase.from("game_rooms").update(patch).eq("id", room.id).in("status", ["waiting", "in_progress"]);
  return { ...room, ...patch };
}

// ---------- Temporadas mensais ----------
// Cada mês (horário de Brasília) tem a sua temporada e o seu ranking; as anteriores ficam arquivadas.
export const ARENA_REWARDS_TEXT =
  "O 1º lugar ganha 1 mês de assinatura Aluno Pro e a insígnia de Campeão no perfil";
const MONTHS_PT = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function arenaSeasonCode(now = new Date()) {
  const br = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return `${br.getUTCFullYear()}-${String(br.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function ensureArenaSeason(supabase, now = new Date()) {
  const code = arenaSeasonCode(now);
  const { data: existing } = await supabase
    .from("arena_seasons")
    .select("season_code, is_active")
    .eq("season_code", code)
    .maybeSingle();
  if (existing?.is_active) return code;

  if (!existing) {
    const [year, month] = code.split("-").map(Number);
    const { error } = await supabase.from("arena_seasons").insert({
      season_code: code,
      title: `Temporada de ${MONTHS_PT[month - 1]} ${year}`,
      rewards_description: ARENA_REWARDS_TEXT,
      starts_at: new Date(Date.UTC(year, month - 1, 1, 3, 0, 0)).toISOString(),
      ends_at: new Date(Date.UTC(year, month, 1, 2, 59, 59)).toISOString(),
      is_active: false,
    });
    if (error && error.code !== "23505") {
      console.error("[Arena] Falha ao criar temporada:", error.message);
      return code;
    }
  }
  await supabase.from("arena_seasons").update({ is_active: false }).neq("season_code", code).eq("is_active", true);
  await supabase.from("arena_seasons").update({ is_active: true }).eq("season_code", code);
  return code;
}

async function addMonthlyScores(supabase, players, battleAt) {
  // A pontuação vale para o mês em que a batalha aconteceu.
  const now = new Date();
  const code =
    arenaSeasonCode(battleAt) === arenaSeasonCode(now)
      ? await ensureArenaSeason(supabase, now)
      : arenaSeasonCode(battleAt);
  for (const [idx, p] of players.entries()) {
    if (!p.clerk_id) continue;
    const { data: row } = await supabase
      .from("arena_monthly_rankings")
      .select("monthly_score, battles_participated, podiums_count")
      .eq("season_code", code)
      .eq("clerk_id", p.clerk_id)
      .maybeSingle();
    const { error } = await supabase.from("arena_monthly_rankings").upsert(
      {
        season_code: code,
        clerk_id: p.clerk_id,
        player_name: p.player_name,
        monthly_score: (row?.monthly_score || 0) + (p.score || 0),
        battles_participated: (row?.battles_participated || 0) + 1,
        podiums_count: (row?.podiums_count || 0) + (idx < 3 ? 1 : 0),
        last_battle_at: now.toISOString(),
      },
      { onConflict: "season_code,clerk_id" }
    );
    if (error) console.error("[Arena] Falha ao somar ranking mensal:", error.message);
  }
}
