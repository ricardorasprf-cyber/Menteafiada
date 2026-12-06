/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/api/cron/arena-engine/route.js
 * Objetivo: Motor de controle da Arena que respeita a janela de concentração
 * de 5 minutos (300 segundos) antes do início oficial, avança perguntas a
 * cada 60 segundos, encerra a partida no pódio e grava o histórico.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { advanceArenaRoom } from "@/lib/arenaEngine";

export const dynamic = "force-dynamic";


export async function GET(req) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get("authorization");

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Credenciais do Supabase não configuradas no servidor." },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);
    const agora = new Date();

    const { data: salasArena, error: salasError } = await supabaseAdmin
      .from("game_rooms")
      .select(`
        id,
        pin,
        status,
        current_question_index,
        question_started_at,
        created_at,
        quiz_id,
        title
      `)
      .eq("is_arena", true)
      .in("status", ["waiting", "in_progress"]);

    if (salasError || !salasArena || salasArena.length === 0) {
      return NextResponse.json({
        message: "Nenhuma batalha ativa na Arena no momento.",
      });
    }

    const atualizacoes = [];
    for (const sala of salasArena) {
      const depois = await advanceArenaRoom(supabaseAdmin, sala, agora);
      if (depois.status !== sala.status || depois.current_question_index !== sala.current_question_index) {
        atualizacoes.push({ pin: sala.pin, status: depois.status, questao: depois.current_question_index });
      }
    }

    return NextResponse.json({
      success: true,
      processadas: salasArena.length,
      atualizacoes,
    });
  } catch (err) {
    console.error("[Arena Engine] Erro na execução:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
