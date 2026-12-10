/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/arena/[pin]/page.js
 * Objetivo: Sala Oficial de Batalha da Arena (/arena/[pin]):
 * - Permite ingresso apenas enquanto a sala estiver aguardando início ('waiting')
 *   ou para participantes já registrados naquela sessão (reconexão segura);
 * - Bloqueia entrada de novos competidores assim que a contagem regressiva
 *   de 5 minutos termina e a batalha começa;
 * - Entrada e respostas pela /api/game: o servidor valida a questão ativa e o prazo, impedindo
 *   que o participante saia e responda novamente para acumular pontos.
 * ============================================================================
 */

"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useTheme } from "@/app/components/ThemeProvider";
import { useLanguage } from "@/contexts/LanguageContext";
import confetti from "canvas-confetti";
import ArenaChat from "@/app/components/ArenaChat";
import QuestionImage from "@/app/components/QuestionImage";
import { sounds } from "@/lib/soundEffects";
import { isArenaEntryOpen, ARENA_QUESTION_MS, ARENA_SLOT_MS } from "@/lib/arenaEngine";

const ARENA_ROOM_STYLES = {
  "theme-classic": {
    mainBg: "bg-slate-50 text-slate-900",
    card: "bg-white border-slate-200 shadow-2xl shadow-slate-200/60 text-slate-900",
    subBox: "bg-slate-50 border-slate-200 text-slate-900",
  },
  "theme-dark": {
    mainBg: "bg-[#070b19] text-slate-100",
    card: "bg-slate-900/95 border-slate-800 shadow-2xl shadow-slate-950/60 text-slate-100",
    subBox: "bg-slate-950/80 border-slate-800 text-slate-100",
  },
  "theme-synthwave": {
    mainBg: "bg-[#03040c] text-cyan-50",
    card: "bg-[#090d22]/95 border-fuchsia-500/40 shadow-[0_0_40px_rgba(217,70,239,0.2)] text-cyan-50",
    subBox: "bg-[#040612]/90 border-cyan-500/30 text-cyan-50",
  },
};

export default function ArenaBattleRoomPage() {
  const params = useParams();
  const router = useRouter();
  const pin = String(params?.pin || "").trim();
  const { user, isLoaded } = useUser();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const styles = ARENA_ROOM_STYLES[theme] || ARENA_ROOM_STYLES["theme-classic"];

  const [room, setRoom] = useState(null);
  const [player, setPlayer] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [playersList, setPlayersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessClosedMsg, setAccessClosedMsg] = useState("");

  const [currentIdx, setCurrentIdx] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [alreadyLocked, setAlreadyLocked] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [scoreGained, setScoreGained] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [revealLeft, setRevealLeft] = useState(0);
  // Alternativa certa de cada questão, liberada pelo servidor depois dos 60 s de resposta.
  const [revealed, setRevealed] = useState({});
  // Respostas deste competidor por questão, para a revisão no fim da batalha.
  const [myAnswers, setMyAnswers] = useState({});
  const [review, setReview] = useState(null);
  // Credencial do convidado (sem login), emitida pelo servidor ao entrar na sala.
  const guestTokenRef = useRef(null);
  const questionsRef = useRef([]);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);
  const arenaHeaders = () =>
    guestTokenRef.current ? { "x-arena-guest-token": guestTokenRef.current } : {};

  const playerDisplayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    "Competidor Arena";

  // Carrega as questões da sala pelo servidor, sem gabarito (a correção é feita em /api/game).
  const loadQuestions = useCallback(async (roomId) => {
    if (!roomId) return;
    const response = await fetch(`/api/game/questions?roomId=${encodeURIComponent(roomId)}`, {
      cache: "no-store",
    }).catch(() => null);
    const data = response?.ok ? (await response.json().catch(() => null))?.questions || [] : [];
    setQuestions(data);
    return data;
  }, []);

  // Pergunta ao servidor se o competidor já respondeu à questão atual
  const checkExistingAnswer = useCallback(async (roomId, playerId, questionId) => {
    setHasAnswered(false);
    setAlreadyLocked(false);
    setSelectedOption(null);
    setScoreGained(0);
    if (!roomId || !playerId || !questionId) return;
    try {
      const params = new URLSearchParams({ roomId, playerId, questionId });
      const res = await fetch(`/api/game?${params}`, {
        cache: "no-store",
        headers: guestTokenRef.current ? { "x-arena-guest-token": guestTokenRef.current } : {},
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.alreadyAnswered) {
        setHasAnswered(true);
        setAlreadyLocked(true);
        setSelectedOption(Number(data.selectedOption));
        const idx = questionsRef.current.findIndex((q) => q.id === questionId);
        if (idx >= 0) setMyAnswers((prev) => ({ ...prev, [idx]: Number(data.selectedOption) }));
      }
    } catch {
      // sem rede: o servidor recusa respostas duplicadas de qualquer forma
    }
  }, []);

  // Inicializa entrada na sala da Arena (bloqueando ingressos tardios após o início)
  useEffect(() => {
    if (!isLoaded || !pin) return;

    async function initArenaRoom() {
      setLoading(true);
      setAccessClosedMsg("");

      // Busca sala na game_rooms (ou game_sessions)
      const { data: arenaRoom } = await supabase
        .from("game_rooms")
        .select("*")
        .eq("pin", pin)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!arenaRoom) {
        setAccessClosedMsg("arena_room_not_found_msg");
        setLoading(false);
        return;
      }

      if (arenaRoom.status === "finished" || arenaRoom.status === "FINALIZADO") {
        setAccessClosedMsg("arena_room_finished_msg");
        setLoading(false);
        return;
      }

      // Entrada pelo servidor: valida a janela (até o horário oficial) e é idempotente para quem já entrou.
      const keyName = `menteafiada_arena_join_${arenaRoom.id}`;
      let joinKey = window.localStorage.getItem(keyName);
      if (!joinKey) {
        joinKey = crypto.randomUUID();
        window.localStorage.setItem(keyName, joinKey);
      }
      const joinRes = await fetch("/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", pin, playerName: playerDisplayName, joinKey }),
      });
      const joined = await joinRes.json().catch(() => null);
      if (!joinRes.ok || !joined?.player) {
        setAccessClosedMsg(
          joinRes.status === 404
            ? "arena_room_not_found_msg"
            : joinRes.status === 409
            ? (isArenaEntryOpen(arenaRoom) ? "arena_room_finished_msg" : "arena_room_entry_closed_msg")
            : "arena_room_join_error_msg"
        );
        setLoading(false);
        return;
      }
      guestTokenRef.current = joined.guestToken || null;
      const activePlayer = joined.player;

      setRoom(arenaRoom);
      setPlayer(activePlayer);
      const qIdx = Number(arenaRoom.current_question_index || 0);
      setCurrentIdx(qIdx);

      const loaded = await loadQuestions(arenaRoom.quiz_id ? arenaRoom.id : null);
      await checkExistingAnswer(arenaRoom.id, activePlayer.id, loaded?.[qIdx]?.id);

      const { data: rank } = await supabase
        .from("game_players")
        .select("id, player_name, score")
        .eq("room_id", arenaRoom.id)
        .order("score", { ascending: false });
      setPlayersList(rank || []);

      setLoading(false);
    }

    initArenaRoom();
  }, [
    isLoaded,
    pin,
    user?.id,
    playerDisplayName,
    loadQuestions,
    checkExistingAnswer,
  ]);

  // Relógio da Arena: o servidor avança a sala pelo horário; o cronômetro é local.
  useEffect(() => {
    if (!room?.id || !player?.id || !pin) return;
    if (room.status === "finished" || room.status === "FINALIZADO") return;
    let cancelled = false;

    const tick = async () => {
      try {
        const res = await fetch(`/api/arena/tick?pin=${pin}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const { room: next } = await res.json();
        if (!next || cancelled) return;
        const nextIdx = Number(next.current_question_index || 0);
        setRoom((prev) => {
          if (prev && prev.status === next.status && Number(prev.current_question_index || 0) === nextIdx) return prev;
          if (next.status === "finished" && prev?.status !== "finished") {
            sounds.playVictory();
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
          }
          return { ...prev, ...next };
        });
        setCurrentIdx((prevIdx) => {
          if (prevIdx !== nextIdx) checkExistingAnswer(room.id, player.id, questionsRef.current[nextIdx]?.id);
          return nextIdx;
        });
      } catch {
        // rede instável: tenta de novo no próximo ciclo
      }
    };

    tick();
    const poll = setInterval(tick, 3000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [room?.id, room?.status, player?.id, pin, checkExistingAnswer]);

  useEffect(() => {
    if (room?.status !== "in_progress" || !room?.question_started_at) return;
    const startedAt = new Date(room.question_started_at).getTime();
    const update = () => {
      setTimeLeft(Math.max(0, Math.ceil((startedAt + ARENA_QUESTION_MS - Date.now()) / 1000)));
      setRevealLeft(Math.max(0, Math.ceil((startedAt + ARENA_SLOT_MS - Date.now()) / 1000)));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [room?.status, room?.question_started_at]);

  // Fim do prazo da questão: busca a alternativa certa (o servidor só libera depois dos 60 s).
  const answerWindowClosed = room?.status === "in_progress" && timeLeft === 0;
  useEffect(() => {
    if (!answerWindowClosed || !room?.id || revealed[currentIdx] !== undefined) return;
    let cancelled = false;
    const fetchReveal = async () => {
      const res = await fetch(`/api/game/questions?roomId=${encodeURIComponent(room.id)}&reveal=${currentIdx}`, { cache: "no-store" }).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (cancelled || !data || data.correctOption === undefined) return;
      setRevealed((prev) => ({ ...prev, [currentIdx]: data.correctOption }));
    };
    fetchReveal();
    // Relógios ligeiramente diferentes: tenta de novo até o servidor liberar.
    const retry = setInterval(fetchReveal, 1500);
    return () => {
      cancelled = true;
      clearInterval(retry);
    };
  }, [answerWindowClosed, room?.id, currentIdx, revealed]);

  // Batalha encerrada: revisão com a resposta certa de todas as questões.
  const roomFinished = room?.status === "finished" || room?.status === "FINALIZADO";
  useEffect(() => {
    if (!roomFinished || !room?.id || review) return;
    fetch(`/api/game/questions?roomId=${encodeURIComponent(room.id)}&reveal=all`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (Array.isArray(data?.correctOptions)) setReview(data.correctOptions); })
      .catch(() => {});
  }, [roomFinished, room?.id, review]);

  // Realtime da sala da Arena
  useEffect(() => {
    if (!room?.id || !player?.id) return;

    const channel = supabase
      .channel(`arena-live-${room.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_rooms",
          filter: `id=eq.${room.id}`,
        },
        async (payload) => {
          const updated = payload.new;
          setRoom(updated);
          const nextIdx = Number(updated.current_question_index || 0);
          setCurrentIdx(nextIdx);
          await checkExistingAnswer(room.id, player.id, questionsRef.current[nextIdx]?.id);

          if (updated.status === "finished" || updated.status === "FINALIZADO") {
            sounds.playVictory();
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "game_players",
        },
        async () => {
          const { data: rank } = await supabase
            .from("game_players")
            .select("id, player_name, score")
            .eq("room_id", room.id)
            .order("score", { ascending: false });
          if (rank) setPlayersList(rank);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id, player?.id, checkExistingAnswer]);

  // Submissão blindada de resposta na Arena
  const handleArenaAnswer = async (optIdx) => {
    if (hasAnswered || !room?.id || !player?.id) return;

    const currentQ = questions[currentIdx];
    if (!currentQ) return;

    sounds.playClick();
    setHasAnswered(true);
    setSelectedOption(optIdx);
    setMyAnswers((prev) => ({ ...prev, [currentIdx]: Number(optIdx) }));

    // O servidor confere a questão ativa, o prazo e calcula os pontos.
    try {
      const res = await fetch("/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...arenaHeaders() },
        body: JSON.stringify({
          roomId: room.id,
          playerId: player.id,
          questionId: currentQ.id,
          selectedOption: Number(optIdx),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setHasAnswered(false);
        setSelectedOption(null);
        setMyAnswers((prev) => { const next = { ...prev }; delete next[currentIdx]; return next; });
        return;
      }
      if (!data.accepted) {
        setAlreadyLocked(true);
        setScoreGained(0);
        if (data.selectedOption !== undefined) setSelectedOption(Number(data.selectedOption));
        return;
      }
      const gained = Number(data.pointsEarned || 0);
      setScoreGained(gained);
      setPlayer((prev) => ({ ...prev, score: Number(data.score ?? prev?.score ?? 0) }));
      if (gained > 0) sounds.playCorrect();
      else sounds.playWrong();
    } catch {
      setHasAnswered(false);
      setSelectedOption(null);
    }
  };

  if (loading) {
    return (
      <div
        className={`min-h-[calc(100vh-70px)] flex items-center justify-center font-sans ${styles.mainBg}`}
      >
        <p className="text-sm font-bold animate-pulse">
          {t("arena_room_connecting", { pin })}
        </p>
      </div>
    );
  }

  if (accessClosedMsg) {
    return (
      <div
        className={`min-h-[calc(100vh-70px)] flex items-center justify-center p-6 font-sans ${styles.mainBg}`}
      >
        <div
          className={`max-w-md w-full border rounded-3xl p-8 text-center space-y-5 ${styles.card}`}
        >
          <span className="text-4xl block">🔒</span>
          <h1 className="text-xl font-black">{t("arena_room_closed_title")}</h1>
          <p className="text-xs opacity-75 leading-relaxed">{t(accessClosedMsg)}</p>
          <Link
            href="/arena"
            className="inline-block w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition"
          >
            {t("arena_room_back_schedule")}
          </Link>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const parseOptions = (question) => {
    if (Array.isArray(question?.options)) return question.options;
    if (typeof question?.options === "string") {
      try { return JSON.parse(question.options || "[]"); } catch { return []; }
    }
    return [];
  };
  const parsedOptions = parseOptions(currentQuestion);
  const correctNow = revealed[currentIdx];
  const isRevealing = correctNow !== undefined && correctNow !== null;
  const optionTone = (idx) => {
    if (!isRevealing) {
      return `${["bg-rose-600 hover:bg-rose-500", "bg-blue-600 hover:bg-blue-500", "bg-amber-600 hover:bg-amber-500", "bg-emerald-600 hover:bg-emerald-500"][idx % 4]} ${hasAnswered || timeLeft === 0 ? "opacity-60 cursor-not-allowed" : ""}`;
    }
    if (idx === correctNow) return "bg-emerald-600 ring-4 ring-emerald-300";
    if (idx === selectedOption) return "bg-rose-700 opacity-90";
    return "bg-slate-500 opacity-40";
  };

  return (
    <div
      className={`min-h-[calc(100vh-70px)] px-4 sm:px-6 py-8 font-sans ${styles.mainBg}`}
    >
      <div className="max-w-2xl mx-auto space-y-6">
        <div
          className={`border rounded-3xl p-6 space-y-5 ${styles.card}`}
        >
          <div className="flex items-center justify-between border-b border-inherit pb-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-purple-500">
                {t("arena_room_header", { pin })}
              </span>
              <p className="font-extrabold text-sm mt-0.5">
                {player?.player_name}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] opacity-65 block">PONTUAÇÃO</span>
              <span className="font-mono font-black text-amber-500 text-lg">
                {player?.score || 0} pts
              </span>
            </div>
          </div>

          {room?.status === "waiting" && (
            <div className="text-center py-8 space-y-3">
              <div className="inline-block w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <h2 className="text-xl font-black">
                {t("arena_room_spot_title")}
              </h2>
              <p className="text-xs opacity-75">
                {t("arena_room_spot_text")}
              </p>
            </div>
          )}

          {(room?.status === "in_progress" ||
            room?.status === "EM_ANDAMENTO") &&
            currentQuestion && (
              <div className="space-y-4">
                <div className="flex justify-between text-xs font-bold opacity-75">
                  <span>
                    {t("arena_room_question_of", { current: currentIdx + 1, total: questions.length })}
                  </span>
                  <span data-testid="arena-timer" className="tabular-nums">
                    {timeLeft > 0 ? `⏱️ ${timeLeft}s` : t("arena_room_next_in", { seconds: revealLeft })}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-center">
                  {currentQuestion.question_text}
                </h2>

                {currentQuestion.image_url && (
                  <QuestionImage
                    key={`${currentIdx}-${currentQuestion.image_url}`}
                    url={currentQuestion.image_url}
                    alt={t("play_question_image")}
                    closeLabel={t("courses_close")}
                  />
                )}

                <div className="grid grid-cols-1 gap-3">
                  {parsedOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      data-testid="arena-option"
                      data-state={isRevealing ? (idx === correctNow ? "correct" : idx === selectedOption ? "wrong" : "idle") : "open"}
                      disabled={hasAnswered || timeLeft === 0}
                      onClick={() => handleArenaAnswer(idx)}
                      className={`w-full p-4 rounded-2xl text-left text-sm font-bold text-white transition cursor-pointer ${optionTone(idx)} ${
                        !isRevealing && selectedOption === idx ? "ring-4 ring-white" : ""
                      }`}
                    >
                      {isRevealing && idx === correctNow ? "✓ " : isRevealing && idx === selectedOption ? "✗ " : ""}
                      {String.fromCharCode(65 + idx)}. {opt}
                    </button>
                  ))}
                </div>

                {isRevealing && (
                  <div
                    data-testid="arena-reveal"
                    role="status"
                    className={`p-4 rounded-2xl border text-center text-xs font-bold ${styles.subBox}`}
                  >
                    {selectedOption === null || selectedOption === undefined ? (
                      <span className="text-amber-500">{t("arena_room_reveal_none", { letter: String.fromCharCode(65 + correctNow) })}</span>
                    ) : selectedOption === correctNow ? (
                      <span className="text-emerald-500">{t("arena_room_reveal_right")}</span>
                    ) : (
                      <span className="text-rose-500">{t("arena_room_reveal_wrong", { letter: String.fromCharCode(65 + correctNow) })}</span>
                    )}
                  </div>
                )}

                {hasAnswered && !isRevealing && (
                  <div
                    className={`p-4 rounded-2xl border text-center text-xs font-bold ${styles.subBox}`}
                  >
                    {alreadyLocked ? (
                      <span className="text-amber-500">
                        {t("arena_room_locked")}
                      </span>
                    ) : scoreGained > 0 ? (
                      <span className="text-emerald-500">
                        {t("arena_room_correct", { points: scoreGained })}
                      </span>
                    ) : (
                      <span className="text-rose-500">
                        {t("arena_room_recorded")}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

          {(room?.status === "finished" || room?.status === "FINALIZADO") && (
            <div className="text-center py-6 space-y-4">
              <h2 className="text-2xl font-black text-amber-500">
                {t("arena_room_over")}
              </h2>
              <p className="text-sm font-bold">
                {t("arena_room_final_score", { points: player?.score || 0 })}
              </p>
              <div className="space-y-2 text-left">
                {playersList.slice(0, 5).map((p, i) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex justify-between text-xs font-bold ${styles.subBox}`}
                  >
                    <span>
                      {i + 1}º {p.player_name}
                    </span>
                    <span className="text-emerald-500">{p.score} pts</span>
                  </div>
                ))}
              </div>
              {review && questions.length > 0 && (
                <div data-testid="arena-review" className="space-y-2 text-left">
                  <h3 className="text-sm font-black">{t("arena_room_review_title")}</h3>
                  {questions.map((question, idx) => {
                    const options = parseOptions(question);
                    const correct = review[idx];
                    const mine = myAnswers[idx];
                    const right = mine !== undefined && mine === correct;
                    return (
                      <div key={question.id || idx} className={`p-3 rounded-xl border text-xs space-y-1 ${styles.subBox}`}>
                        <p className="font-bold">{idx + 1}. {question.question_text}</p>
                        <p className="text-emerald-500 font-bold">
                          ✓ {correct !== null && correct !== undefined ? `${String.fromCharCode(65 + correct)}. ${options[correct] ?? ""}` : "—"}
                        </p>
                        <p className={right ? "text-emerald-500" : "text-rose-500"}>
                          {mine === undefined
                            ? t("arena_room_review_skipped")
                            : t(right ? "arena_room_review_you_right" : "arena_room_review_you_wrong", { answer: `${String.fromCharCode(65 + mine)}. ${options[mine] ?? ""}` })}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
              <Link
                href="/arena"
                className="inline-block w-full py-3 rounded-xl bg-purple-600 text-white font-bold text-xs"
              >
                {t("arena_room_back_ranking")}
              </Link>
            </div>
          )}
        </div>

        {room?.id && player?.player_name && (
          <ArenaChat
            sessionId={room.id}
            playerName={player.player_name}
            userClerkId={user?.id}
          />
        )}
      </div>
    </div>
  );
}