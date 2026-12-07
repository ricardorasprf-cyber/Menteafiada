/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/components/LiveWordCloud.js
 * Objetivo: Nuvem de Palavras interativa em tempo real para salas ao vivo.
 * Permite ao instrutor abrir uma rodada de brainstorming em qualquer ponto
 * da aula/quiz, visualizar as palavras dos alunos ganhando destaque
 * proporcional à frequência e enviar o histórico consolidado para o
 * Relatório Final da Partida.
 * ============================================================================
 */

"use client";

import React, { useState, useEffect, useMemo, useRef, useId } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/lib/supabase";

const CLOUD_PALETTE = [
  "text-indigo-700 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-indigo-300",
  "text-purple-800 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-purple-300",
  "text-emerald-800 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-emerald-300",
  "text-amber-800 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-amber-300",
  "text-cyan-800 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-cyan-300",
  "text-rose-800 [html:is([data-theme=dark],[data-theme=synthwave])_&]:text-rose-300",
];

export function LiveWordCloud({
  sessionId,
  isHost = false,
  playerName = "Participante",
  isOpen = false,
  onClose,
  onWordsUpdate,
}) {
  const dialogTitle = useId();
  const { t, locale } = useLanguage();
  const [promptDraft, setPromptQuestion] = useState(null);
  const promptQuestion = promptDraft ?? t("cloud_default");
  const [activePrompt, setActivePrompt] = useState(null);
  // Rodada atual: cada lançamento é uma nuvem própria no relatório do professor.
  const [round, setRound] = useState(null);
  const [wordsList, setWordsList] = useState([]);
  const [studentInput, setStudentInput] = useState("");
  const [submittedCount, setSubmittedCount] = useState(0);
  const channelRef = useRef(null);

  useEffect(() => {
    if (!sessionId) return;

    const channel = supabase.channel(`wordcloud-session-${sessionId}`, {
      config: {
        broadcast: { self: true },
      },
    });

    channel
      .on("broadcast", { event: "wc_start" }, ({ payload }) => {
        setActivePrompt(payload.prompt);
        setRound({ id: String(payload.roundId ?? Date.now()), prompt: payload.prompt });
        setWordsList([]);
        setSubmittedCount(0);
      })
      .on("broadcast", { event: "wc_stop" }, () => {
        setActivePrompt(null);
      })
      .on("broadcast", { event: "wc_submit" }, ({ payload }) => {
        if (!payload?.word) return;
        const normalized = String(payload.word).trim().toUpperCase();
        if (!normalized) return;

        setWordsList((prev) => [
          ...prev,
          {
            word: normalized,
            author: payload.author || "Anônimo",
            ts: Date.now(),
          },
        ]);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleStartCloud = async (e) => {
    e.preventDefault();
    if (!promptQuestion.trim() || !channelRef.current) return;

    await channelRef.current.send({
      type: "broadcast",
      event: "wc_start",
      payload: { prompt: promptQuestion.trim(), roundId: String(Date.now()) },
    });
  };

  const handleStopCloud = async () => {
    if (!channelRef.current) return;
    await channelRef.current.send({
      type: "broadcast",
      event: "wc_stop",
      payload: {},
    });
    if (onClose) onClose();
  };

  const handleSendWord = async (e) => {
    e.preventDefault();
    const cleaned = studentInput.trim();
    if (!cleaned || !channelRef.current || submittedCount >= 3) return;

    await channelRef.current.send({
      type: "broadcast",
      event: "wc_submit",
      payload: {
        word: cleaned,
        author: playerName,
      },
    });

    setStudentInput("");
    setSubmittedCount((prev) => prev + 1);
  };

  const aggregatedWords = useMemo(() => {
    const map = new Map();
    wordsList.forEach((item) => {
      map.set(item.word, (map.get(item.word) || 0) + 1);
    });

    const entries = Array.from(map.entries()).map(([word, count], index) => ({
      word,
      count,
      colorClass: CLOUD_PALETTE[index % CLOUD_PALETTE.length],
    }));

    return entries.sort((a, b) => b.count - a.count);
  }, [wordsList]);

  // Notifica o painel do anfitrião para registro no relatório final
  useEffect(() => {
    if (isHost && typeof onWordsUpdate === "function" && aggregatedWords.length > 0) {
      onWordsUpdate({
        roundId: round?.id ?? "unico",
        prompt: round?.prompt || activePrompt || promptQuestion,
        words: aggregatedWords,
        totalSubmissions: wordsList.length,
      });
    }
  }, [aggregatedWords, activePrompt, promptQuestion, round, wordsList.length, isHost, onWordsUpdate]);

  const maxFrequency =
    aggregatedWords.length > 0 ? aggregatedWords[0].count : 1;
  const minFrequency = aggregatedWords.at(-1)?.count ?? 1;

  if (!isHost && !activePrompt) {
    return null;
  }

  if (isHost && !isOpen && !activePrompt) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-[998] animate-in fade-in duration-200">
      <div role="dialog" aria-labelledby={dialogTitle} className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-5xl w-full p-4 sm:p-6 md:p-8 shadow-2xl space-y-6 relative">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-cyan-500 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/30">
              ☁️ {t("cloud_live")}
            </span>
            <h2 id={dialogTitle} className="text-xl md:text-3xl font-black mt-1.5">
              {activePrompt || t("cloud_start")}
            </h2>
          </div>

          {isHost && (
            <button
              type="button"
              onClick={activePrompt ? handleStopCloud : onClose}
              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/30 text-xs font-bold cursor-pointer"
            >
              {activePrompt ? t("cloud_stop") : `${t("host_close")} ✕`}
            </button>
          )}
        </div>

        {isHost && !activePrompt && (
          <form onSubmit={handleStartCloud} className="space-y-4">
            <div>
              <label htmlFor={dialogTitle + "-prompt"} className="text-xs font-bold opacity-80 block mb-1.5">
                {t("cloud_prompt_label")}
              </label>
              <input
                type="text"
                id={dialogTitle + "-prompt"}
                value={promptQuestion}
                onChange={(e) => setPromptQuestion(e.target.value)}
                placeholder={t("cloud_example")}
                className="w-full bg-[var(--background)] border border-[var(--card-border)] rounded-xl p-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-extrabold rounded-xl shadow-lg text-sm cursor-pointer transition"
            >
              🚀 {t("cloud_project")}
            </button>
          </form>
        )}

        {!isHost && activePrompt && (
          <form onSubmit={handleSendWord} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={28}
                aria-label={t("cloud_input")}
                value={studentInput}
                onChange={(e) => setStudentInput(e.target.value)}
                disabled={submittedCount >= 3}
                placeholder={
                  submittedCount >= 3
                    ? t("cloud_limit")
                    : t("cloud_input")
                }
                className="flex-1 bg-[var(--background)] border border-[var(--card-border)] rounded-xl p-3.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <button
                type="submit"
                disabled={!studentInput.trim() || submittedCount >= 3}
                className="px-6 py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
              >
                {t("cloud_submit")}
              </button>
            </div>
            <p role="status" className="text-sm font-medium opacity-80">
              {t("cloud_counter", { count: submittedCount.toLocaleString(locale) })}
            </p>
          </form>
        )}

        {activePrompt && (
          <div className="bg-[var(--background)] border border-[var(--card-border)] rounded-3xl p-4 sm:p-8 min-h-[220px] md:min-h-[320px] flex items-center justify-center bg-linear-to-br from-indigo-500/5 via-transparent to-cyan-500/5">
            {aggregatedWords.length === 0 ? (
              <div className="text-center space-y-2 opacity-60">
                <span className="text-4xl block motion-safe:animate-bounce">☁️</span>
                <p className="text-xs font-semibold">
                  {t("cloud_waiting")}
                </p>
              </div>
            ) : (
              <ul className="relative grid w-full max-w-3xl grid-cols-2 items-center gap-x-3 gap-y-2 sm:gap-x-5 sm:gap-y-3" role="list">
                {aggregatedWords.map((item, index) => {
                  const spread = maxFrequency - minFrequency;
                  const prominence = spread ? (item.count - minFrequency) / spread : 1;
                  const largestSize = spread || aggregatedWords.length === 1 ? 5.75 : 3;
                  const fontSize = 1.15 + Math.pow(prominence, 1.35) * (largestSize - 1.15);
                  const row = index === 0 ? 2 : [1, 3, 1, 3][(index - 1) % 4];
                  const column = index === 0 ? "1 / -1" : (index - 1) % 4 < 2 ? 1 : 2;
                  const alignment = index === 0
                    ? "justify-self-center"
                    : column === 1 ? "justify-self-end" : "justify-self-start";

                  return (
                    <li
                      key={item.word}
                      style={{
                        gridRow: index < 5 ? row : undefined,
                        gridColumn: index < 5 ? column : undefined,
                        fontSize: `clamp(1rem, ${(fontSize * 2.45).toFixed(2)}vw, ${fontSize.toFixed(2)}rem)`,
                      }}
                      className={`max-w-full text-center leading-[1.05] tracking-tight [overflow-wrap:anywhere] ${item.count === maxFrequency ? "font-black" : "font-semibold"} ${alignment} ${item.colorClass}`}
                    >
                      {item.word}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {activePrompt && (
          <div className="flex flex-wrap items-end justify-between gap-4 text-sm">
            <div className="space-y-1 opacity-80">
              <p>{t("cloud_total")} <strong>{wordsList.length}</strong></p>
              <p>{t("cloud_unique")} {aggregatedWords.length}</p>
            </div>
            {aggregatedWords.length > 0 && (
              <table className="ml-auto w-full max-w-64 table-fixed border-collapse text-xs">
                <caption className="pb-1 text-left font-bold">{t("cloud_top_words")}</caption>
                <thead>
                  <tr className="border-b border-[var(--card-border)]">
                    <th scope="col" className="py-1 pr-2 text-left font-semibold">{t("cloud_word")}</th>
                    <th scope="col" className="w-24 py-1 text-right font-semibold">{t("cloud_occurrences")}</th>
                  </tr>
                </thead>
                <tbody>
                  {aggregatedWords.slice(0, 3).map(({ word, count }) => (
                    <tr key={word} className="border-b border-[var(--card-border)]">
                      <th scope="row" className="py-1 pr-2 text-left font-medium [overflow-wrap:anywhere]">{word}</th>
                      <td className="py-1 text-right font-bold tabular-nums">{count.toLocaleString(locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default LiveWordCloud;
