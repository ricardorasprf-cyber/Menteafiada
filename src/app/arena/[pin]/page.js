/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/arena/[pin]/page.js
 * Objetivo: Sala Oficial de Batalha da Arena (/arena/[pin]):
 * - Permite ingresso apenas enquanto a sala estiver aguardando início ('waiting')
 *   ou para participantes já registrados naquela sessão (reconexão segura);
 * - Bloqueia entrada de novos competidores assim que a contagem regressiva
 *   de 5 minutos termina e a batalha começa;
 * - Restaura respostas da Arena pela API e deixa a pontuação a cargo do servidor.
 * ============================================================================
 */

"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useTheme } from "@/app/components/ThemeProvider";
import { useLanguage } from "@/contexts/LanguageContext";
import confetti from "canvas-confetti";
import ArenaChat from "@/app/components/ArenaChat";
import { sounds } from "@/lib/soundEffects";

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

function getChoices(options) {
  let parsed = options;
  if (typeof options === "string") {
    try {
      parsed = JSON.parse(options);
    } catch {
      return [];
    }
  }
  if (parsed?.type === "true_false") parsed = parsed.choices;
  return Array.isArray(parsed) ? parsed : [];
}

function answerErrorKey(status, fallback) {
  if (status === 403) return "arena_participation_denied";
  if (status === 404) return "arena_room_not_found";
  if (status === 409) return "arena_question_closed";
  return fallback;
}

export default function ArenaBattleRoomPage() {
  const params = useParams();

  const pin = String(params?.pin || "").trim();
  const { user, isLoaded } = useUser();
  const { theme } = useTheme();
  const { t, locale } = useLanguage();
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
  const [guestToken, setGuestToken] = useState(null);
  const [answerError, setAnswerError] = useState("");
  const submission = useRef(null);

  const playerDisplayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    "Competidor Arena";

  const userId = user?.id;
  const roomId = room?.id;
  const playerId = player?.id;
  const activeQuestionId = questions[currentIdx]?.id;
  const roomStatus = room?.status;

  const loadRanking = useCallback(async (id) => {
    const { data } = await supabase.from("game_players")
      .select("id, player_name, score")
      .eq("room_id", id)
      .order("score", { ascending: false })
      .order("joined_at", { ascending: true })
      .order("id", { ascending: true });
    return data;
  }, []);

  useEffect(() => {
    if (!isLoaded || !pin) return;
    const controller = new AbortController();

    async function enterRoom() {
      if (controller.signal.aborted) return;
      setLoading(true);
      setAccessClosedMsg("");
      try {
        let joinKey;
        if (!userId) {
          const storageKey = `menteafiada_arena_join_${pin}`;
          joinKey = localStorage.getItem(storageKey) || crypto.randomUUID();
          localStorage.setItem(storageKey, joinKey);
        }
        const response = await fetch("/api/game", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join", pin, playerName: playerDisplayName, joinKey }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          const problem = response.status === 409 ? "arena_join_closed" : answerErrorKey(response.status, "arena_join_failed");
          setAccessClosedMsg(problem);
          return;
        }
        const data = await response.json();

        const [{ data: questionRows, error }, ranking] = await Promise.all([
          supabase.from("questions")
            .select("id, question_text, options, image_url")
            .eq("quiz_id", data.room.quiz_id)
            .order("question_order", { ascending: true })
            .order("id", { ascending: true })
            .abortSignal(controller.signal),
          loadRanking(data.room.id),
        ]);
        if (controller.signal.aborted) return;
        if (error) {
          setAccessClosedMsg("arena_questions_failed");
          return;
        }
        setRoom(data.room);
        setPlayer(data.player);
        setGuestToken(data.guestToken || null);
        setCurrentIdx(Number(data.room.current_question_index || 0));
        setQuestions(questionRows || []);
        setPlayersList(ranking || []);
      } catch {
        if (!controller.signal.aborted) setAccessClosedMsg("arena_join_failed");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    queueMicrotask(enterRoom);
    return () => controller.abort();
  }, [isLoaded, pin, userId, playerDisplayName, loadRanking]);

  useEffect(() => {
    if (!roomId || !playerId) return;
    let active = true;
    const refreshRanking = async () => {
      const rank = await loadRanking(roomId);
      if (active && rank) setPlayersList(rank);
    };
    const channel = supabase
      .channel(`arena-live-${roomId}`)
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "game_rooms", filter: `id=eq.${roomId}`,
      }, ({ new: updated }) => {
        if (!active) return;
        setRoom(updated);
        setCurrentIdx(Number(updated.current_question_index || 0));
        if (updated.status === "finished") {
          refreshRanking();
          sounds.playVictory();
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        }
      })
      .on("postgres_changes", {
        event: "*", schema: "public", table: "game_players", filter: `room_id=eq.${roomId}`,
      }, refreshRanking)
      .subscribe(async (status) => {
        if (status !== "SUBSCRIBED") return;
        const { data } = await supabase.from("game_rooms")
          .select("id, status, current_question_index, question_started_at")
          .eq("id", roomId).maybeSingle();
        if (active && data) {
          setRoom((previous) => ({ ...previous, ...data }));
          setCurrentIdx(Number(data.current_question_index || 0));
          refreshRanking();
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [roomId, playerId, loadRanking]);

  useEffect(() => {
    if (!roomId || !playerId || !activeQuestionId || roomStatus !== "in_progress") return;
    const controller = new AbortController();

    async function restoreAnswer() {
      if (controller.signal.aborted) return;
      setHasAnswered(true);
      setAlreadyLocked(false);
      setSelectedOption(null);
      setScoreGained(0);
      setAnswerError("");
      try {
        const params = new URLSearchParams({ roomId, playerId, questionId: activeQuestionId });
        const response = await fetch(`/api/game?${params}`, {
          headers: guestToken ? { "x-arena-guest-token": guestToken } : {},
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setAnswerError(answerErrorKey(response.status, "arena_restore_failed"));
          setHasAnswered(false);
          return;
        }
        const data = await response.json();
        if (controller.signal.aborted) return;
        setAlreadyLocked(data.alreadyAnswered);
        setHasAnswered(data.alreadyAnswered);
        setSelectedOption(data.alreadyAnswered ? Number(data.selectedOption) : null);
        setPlayer((previous) => ({ ...previous, score: data.score }));
      } catch {
        if (!controller.signal.aborted) {
          setAnswerError("arena_restore_failed");
          setHasAnswered(false);
        }
      }
    }

    queueMicrotask(restoreAnswer);
    return () => {
      controller.abort();
      submission.current?.abort();
      submission.current = null;
    };
  }, [roomId, playerId, activeQuestionId, roomStatus, guestToken]);

  const handleArenaAnswer = async (option) => {
    if (hasAnswered || !roomId || !playerId || !activeQuestionId || submission.current) return;
    const controller = new AbortController();
    submission.current = controller;
    sounds.playClick();
    setHasAnswered(true);
    setAnswerError("");
    try {
      const response = await fetch("/api/game", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestToken ? { "x-arena-guest-token": guestToken } : {}),
        },
        body: JSON.stringify({ roomId, playerId, questionId: activeQuestionId, selectedOption: option }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setAnswerError(answerErrorKey(response.status, "arena_submit_failed"));
        setHasAnswered(false);
        return;
      }
      const data = await response.json();
      if (controller.signal.aborted) return;
      setAlreadyLocked(data.duplicate);
      setSelectedOption(Number(data.selectedOption));
      setScoreGained(data.pointsEarned);
      setPlayer((previous) => ({ ...previous, score: data.score }));
      if (data.accepted) {
        if (data.pointsEarned > 0) sounds.playCorrect();
        else sounds.playWrong();
      }
    } catch {
      if (!controller.signal.aborted) {
        setAnswerError("arena_submit_failed");
        setHasAnswered(false);
      }
    } finally {
      if (submission.current === controller) submission.current = null;
    }
  };

  if (loading) {
    return (
      <div
        className={`min-h-[calc(100vh-70px)] flex items-center justify-center font-sans ${styles.mainBg}`}
      >
        <p className="text-sm font-bold animate-pulse">
          {t("arena_connecting", { pin })}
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
          <h1 className="text-xl font-black">{t("arena_access_unavailable")}</h1>
          <p className="text-xs opacity-75 leading-relaxed">{t(accessClosedMsg)}</p>
          <Link
            href="/arena"
            className="inline-block w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition"
          >
            ← {t("arena_back_schedule")}
          </Link>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const parsedOptions = getChoices(currentQuestion?.options);
  const formatNumber = (value) => Number(value || 0).toLocaleString(locale);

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
                ⚔️ {t("arena_room_pin", { pin })}
              </span>
              <p className="font-extrabold text-sm mt-0.5">
                {player?.player_name}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] opacity-65 block">{t("arena_score")}</span>
              <span className="font-mono font-black text-amber-500 text-lg">
                {t("arena_score_points", { score: formatNumber(player?.score) })}
              </span>
            </div>
          </div>

          {room?.status === "waiting" && (
            <div className="text-center py-8 space-y-3">
              <div className="inline-block w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <h2 className="text-xl font-black">
                {t("arena_seat_reserved")}
              </h2>
              <p className="text-xs opacity-75">
                {t("arena_wait_start")}
              </p>
            </div>
          )}

          {(room?.status === "in_progress" ||
            room?.status === "EM_ANDAMENTO") &&
            currentQuestion && (
              <div className="space-y-4">
                <div className="flex justify-between text-xs font-bold opacity-75">
                  <span>
                    {t("arena_question_progress", { current: formatNumber(currentIdx + 1), total: formatNumber(questions.length) })}
                  </span>
                  <span>🛡️ {t("arena_one_answer")}</span>
                </div>

                <h2 className="text-lg font-bold text-center">
                  {currentQuestion.question_text}
                </h2>

                {answerError && <p role="alert" className="text-sm text-rose-500">{t(answerError)}</p>}
                {parsedOptions.length === 0 && (
                  <p className="text-center text-sm">{t("arena_unsupported_format")}</p>
                )}

                <div className="grid grid-cols-1 gap-3">
                  {parsedOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handleArenaAnswer(idx)}
                      className={`w-full p-4 rounded-2xl text-left text-sm font-bold text-white transition cursor-pointer ${
                        [
                          "bg-rose-600 hover:bg-rose-500",
                          "bg-blue-600 hover:bg-blue-500",
                          "bg-amber-600 hover:bg-amber-500",
                          "bg-emerald-600 hover:bg-emerald-500",
                        ][idx % 4]
                      } ${hasAnswered ? "opacity-60 cursor-not-allowed" : ""} ${
                        selectedOption === idx ? "ring-4 ring-white" : ""
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                    </button>
                  ))}
                </div>

                {hasAnswered && (
                  <div
                    className={`p-4 rounded-2xl border text-center text-xs font-bold ${styles.subBox}`}
                  >
                    {alreadyLocked ? (
                      <span className="text-amber-500">
                        🔒 {t("arena_answer_duplicate")}
                      </span>
                    ) : scoreGained > 0 ? (
                      <span className="text-emerald-500">
                        🎉 {t("arena_answer_correct", { score: formatNumber(scoreGained) })}
                      </span>
                    ) : (
                      <span className="text-rose-500">
                        ❌ {t("arena_answer_recorded")}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

          {(room?.status === "finished" || room?.status === "FINALIZADO") && (
            <div className="text-center py-6 space-y-4">
              <h2 className="text-2xl font-black text-amber-500">
                🏆 {t("arena_battle_finished")}
              </h2>
              <p className="text-sm font-bold">
                {t("arena_final_score", { score: formatNumber(player?.score) })}
              </p>
              <div className="space-y-2 text-left">
                {playersList.slice(0, 5).map((p, i) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex justify-between text-xs font-bold ${styles.subBox}`}
                  >
                    <span>
                      #{formatNumber(i + 1)} {p.player_name}
                    </span>
                    <span className="text-emerald-500">{t("arena_score_points", { score: formatNumber(p.score) })}</span>
                  </div>
                ))}
              </div>
              <Link
                href="/arena"
                className="inline-block w-full py-3 rounded-xl bg-purple-600 text-white font-bold text-xs"
              >
                {t("arena_back_ranking")}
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
