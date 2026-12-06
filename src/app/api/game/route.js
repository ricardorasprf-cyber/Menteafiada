import { createHash, createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const GUEST_TOKEN = /^[a-f0-9]{64}$/;
const isUuid = (value) => typeof value === "string" && UUID.test(value);
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const errorResponse = (error, status) => NextResponse.json({ error }, { status });

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key) : null;
}

async function arenaRpc(operation, args, extra = {}) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return errorResponse("Arena indisponível. Tente novamente.", 503);
  const { data, error } = await supabase.rpc(operation, args);
  if (error || !data) {
    console.error("[Arena API] Falha na operação:", operation, error?.code);
    return errorResponse("Não foi possível concluir a operação na Arena.", 500);
  }
  if (data.error) return errorResponse(data.error, data.status);
  return NextResponse.json({ ...data, ...extra, success: true }, {
    headers: { "Cache-Control": "no-store" },
  });
}

async function joinRoom({ pin, playerName, joinKey }) {
  if (typeof pin !== "string" || !/^\d{1,10}$/.test(pin)) {
    return errorResponse("Informe um PIN válido da Arena.", 400);
  }

  const { userId } = await auth();
  let guestToken;
  if (!userId) {
    if (!isUuid(joinKey)) return errorResponse("Não foi possível identificar o convidado.", 400);
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) return errorResponse("Arena indisponível. Tente novamente.", 503);
    // A mesma tentativa pode ser reenviada após perda da resposta, sem criar outro jogador.
    guestToken = createHmac("sha256", key).update(`arena-guest:${pin}:${joinKey}`).digest("hex");
  }

  const name = typeof playerName === "string" ? playerName.trim().slice(0, 80) : "";
  return arenaRpc("join_arena_room", {
    p_pin: pin,
    p_clerk_id: userId || null,
    p_player_name: name || "Competidor Arena",
    p_guest_hash: guestToken ? hashToken(guestToken) : null,
  }, guestToken ? { guestToken } : {});
}

async function answer(req, { roomId, playerId, questionId }, selectedOption = null) {
  if (![roomId, playerId, questionId].every(isUuid)) {
    return errorResponse("Sala, jogador ou questão inválida.", 400);
  }
  const { userId } = await auth();
  const token = req.headers.get("x-arena-guest-token");
  if (!userId && (!token || !GUEST_TOKEN.test(token))) {
    return errorResponse("Participação não autorizada nesta sala.", 403);
  }

  return arenaRpc("record_arena_answer", {
    p_room_id: roomId,
    p_player_id: playerId,
    p_question_id: questionId,
    p_clerk_id: userId || null,
    p_guest_hash: userId ? null : hashToken(token),
    p_selected: selectedOption,
  });
}

export async function GET(req) {
  try {
    return await answer(req, Object.fromEntries(new URL(req.url).searchParams));
  } catch (error) {
    console.error("[Arena API] Erro ao consultar resposta:", error);
    return errorResponse("Não foi possível consultar a resposta.", 500);
  }
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return errorResponse("Envie os dados da Arena em JSON.", 400);
  }
  try {
    if (body.action === "join") return await joinRoom(body);
    if (!Number.isSafeInteger(body.selectedOption) || body.selectedOption < 0 || body.selectedOption > 2147483647) {
      return errorResponse("Selecione uma alternativa válida.", 400);
    }
    return await answer(req, body, body.selectedOption);
  } catch (error) {
    console.error("[Arena API] Erro ao processar participação:", error);
    return errorResponse("Não foi possível concluir a operação na Arena.", 500);
  }
}
