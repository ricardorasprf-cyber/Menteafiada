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

export const dynamic = "force-dynamic";

// Janela de concentração antes de iniciar a 1ª pergunta: 5 minutos (300s)
const PRE_START_WINDOW_SECONDS = 300;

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
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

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
        quizzes (
          id,
          title,
          questions (id)
        )
      `)
      .eq("is_arena", true)
      .in("status", ["waiting", "in_progress"]);

    if (salasError) throw salasError;
    if (!salasArena?.length) {
      return NextResponse.json({
        message: "Nenhuma batalha ativa na Arena no momento.",
      });
    }

    const atualizacoes = [];
    const falhas = [];

    async function registrarAtualizacao(sala, operation, message) {
      const { data, error } = await operation;
      if (error) {
        console.error("[Arena Engine] Falha na sala:", sala.id, error.code);
        falhas.push(sala.pin);
      } else if (data?.id || data?.finished) {
        atualizacoes.push({ pin: sala.pin, acao: message });
      }
    }

    for (const sala of salasArena) {
      const totalPerguntas = sala.quizzes?.questions?.length || 0;
      const indexAtual = sala.current_question_index || 0;

      // 1. Sala aguardando na janela de concentração de 5 minutos (300 segundos)
      if (sala.status === "waiting") {
        const tempoCriacao = new Date(sala.created_at).getTime();
        const decorridoEspera = (agora.getTime() - tempoCriacao) / 1000;

        if (decorridoEspera >= PRE_START_WINDOW_SECONDS) {
          const operation = supabaseAdmin
            .from("game_rooms")
            .update({
              status: "in_progress",
              current_question_index: 0,
              question_started_at: agora.toISOString(),
            })
            .eq("id", sala.id)
            .eq("status", "waiting")
            .select("id").maybeSingle();

          await registrarAtualizacao(sala, operation, "Partida iniciada após 5 minutos de concentração");
        }
        continue;
      }

      // 2. Sala em andamento: avança a cada 60 segundos
      if (sala.status === "in_progress") {
        const inicioQuestao = sala.question_started_at
          ? new Date(sala.question_started_at).getTime()
          : agora.getTime();
        const decorridoQuestao = (agora.getTime() - inicioQuestao) / 1000;

        if (decorridoQuestao >= 60) {
          const proximoIndice = indexAtual + 1;

          if (proximoIndice < totalPerguntas) {
            const operation = supabaseAdmin
              .from("game_rooms")
              .update({
                current_question_index: proximoIndice,
                question_started_at: agora.toISOString(),
              })
              .eq("id", sala.id)
              .eq("status", "in_progress")
              .eq("question_started_at", sala.question_started_at)
              .select("id").maybeSingle();

            await registrarAtualizacao(sala, operation, `Avançou para questão ${proximoIndice + 1}/${totalPerguntas}`);
          } else {
            await registrarAtualizacao(sala,
              supabaseAdmin.rpc("finish_arena_room", { p_room_id: sala.id }),
              "Partida encerrada e histórico registrado"
            );
          }
        }
      }
    }

    return NextResponse.json({
      success: falhas.length === 0,
      processadas: salasArena.length,
      atualizacoes,
      falhas,
    }, { status: falhas.length ? 500 : 200 });
  } catch (err) {
    console.error("[Arena Engine] Erro na execução:", err);
    return NextResponse.json({ error: "Não foi possível processar a Arena." }, { status: 500 });
  }
}
