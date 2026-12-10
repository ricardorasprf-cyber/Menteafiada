"use client";

// Tela da Arena de Questões: escolha do tema, questão a questão, com a alternativa certa
// e o comentário depois de cada resposta. A correção e o limite diário ficam no servidor (/api/practice).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/app/components/ThemeProvider";
import { QUIZ_CATEGORIES } from "@/constants/categories";

const STYLES = {
  "theme-classic": {
    hero: "bg-gradient-to-r from-indigo-50 via-purple-50 to-white border-slate-200",
    card: "bg-white border-slate-200 shadow-sm",
    muted: "text-slate-500",
    primary: "bg-indigo-600 hover:bg-indigo-500 text-white",
    secondary: "bg-white border-slate-300 hover:border-indigo-400 text-slate-800",
    option: "bg-white border-slate-300 hover:border-indigo-500 hover:bg-indigo-50",
    accent: "text-indigo-600",
    note: "bg-indigo-50 border-indigo-200 text-slate-800",
  },
  "theme-dark": {
    hero: "bg-gradient-to-b from-slate-900 to-[#070b19] border-slate-800",
    card: "bg-slate-900/80 border-slate-800",
    muted: "text-slate-400",
    primary: "bg-purple-600 hover:bg-purple-500 text-white",
    secondary: "bg-slate-900 border-slate-700 hover:border-purple-500 text-slate-100",
    option: "bg-slate-950 border-slate-700 hover:border-purple-500 hover:bg-slate-800",
    accent: "text-purple-400",
    note: "bg-purple-500/10 border-purple-500/30 text-slate-100",
  },
  "theme-synthwave": {
    hero: "bg-gradient-to-r from-fuchsia-950/40 via-[#080c1f] to-cyan-950/30 border-fuchsia-500/30",
    card: "bg-[#090d22]/90 border-fuchsia-500/30",
    muted: "text-cyan-100/70",
    primary: "bg-gradient-to-r from-fuchsia-600 to-cyan-500 hover:from-fuchsia-500 hover:to-cyan-400 text-white",
    secondary: "bg-[#090d22] border-cyan-500/40 hover:border-fuchsia-400 text-cyan-100",
    option: "bg-[#040612] border-cyan-500/40 hover:border-fuchsia-400 hover:bg-fuchsia-500/10",
    accent: "text-cyan-300",
    note: "bg-cyan-500/10 border-cyan-500/30 text-cyan-50",
  },
  "theme-sepia": {
    hero: "bg-gradient-to-r from-[#f5efe2] via-[#fffdf8] to-[#fffdf8] border-[#e6dec8]",
    card: "bg-[#fffdf8] border-[#e6dec8]",
    muted: "text-[#78716c]",
    primary: "bg-amber-700 hover:bg-amber-600 text-white",
    secondary: "bg-[#f3ece0] border-[#d6cbb2] hover:border-amber-600 text-[#292524]",
    option: "bg-[#fffdf8] border-[#d6cbb2] hover:border-amber-600 hover:bg-[#f5efe2]",
    accent: "text-amber-800",
    note: "bg-amber-50 border-amber-200 text-[#292524]",
  },
};

const CATEGORY_INFO = Object.fromEntries(QUIZ_CATEGORIES.map((category) => [category.id, category]));
const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const MAX_EXCLUDE = 150;

export default function PracticeArena() {
  const { t, locale } = useLanguage();
  const { theme } = useTheme();
  const styles = STYLES[theme] || STYLES["theme-classic"];

  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [session, setSession] = useState(null); // { category, mode, seen, answered, correct }
  const [current, setCurrent] = useState(null); // resposta de GET com categoria
  const [result, setResult] = useState(null); // resposta de POST
  const [busy, setBusy] = useState(false);
  const [answerError, setAnswerError] = useState(false);
  const questionRef = useRef(null);

  const number = (value) => new Intl.NumberFormat(locale).format(value ?? 0);

  const fetchOverview = useCallback(
    () =>
      fetch("/api/practice", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
        .then((data) => {
          setOverview(data);
          setLoadError(false);
        })
        .catch(() => setLoadError(true)),
    []
  );

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const loadOverview = () => {
    setLoadError(false);
    fetchOverview();
  };

  const loadNext = async (category, mode, seen) => {
    setBusy(true);
    setResult(null);
    setAnswerError(false);
    try {
      const params = new URLSearchParams({ category, mode });
      if (seen.length) params.set("exclude", seen.slice(-MAX_EXCLUDE).join(","));
      const response = await fetch(`/api/practice?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      setOverview(data);
      setCurrent(data);
    } catch {
      setCurrent({ failed: true });
    } finally {
      setBusy(false);
    }
  };

  const startSession = (category, mode) => {
    const next = { category, mode, seen: [], answered: 0, correct: 0 };
    setSession(next);
    setCurrent(null);
    loadNext(category, mode, []);
  };

  const leaveSession = () => {
    setSession(null);
    setCurrent(null);
    setResult(null);
    loadOverview();
  };

  const answer = async (option) => {
    const question = current?.question;
    if (!question || result || busy) return;
    setBusy(true);
    setAnswerError(false);
    try {
      const response = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, option }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 429 && data.error === "daily_limit") {
        setCurrent((prev) => ({ ...prev, question: null, limitReached: true, quota: data.quota || prev?.quota }));
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      setResult({ ...data, selectedOption: option });
      setOverview((prev) => (prev ? { ...prev, quota: data.quota?.daily ? data.quota : prev.quota } : prev));
      setSession((prev) => prev && ({
        ...prev,
        seen: [...prev.seen, question.id],
        answered: prev.answered + 1,
        correct: prev.correct + (data.isCorrect ? 1 : 0),
      }));
    } catch {
      setAnswerError(true);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (current?.question) questionRef.current?.focus();
  }, [current?.question]);

  const quota = overview?.quota;
  const quotaLine = quota && (
    quota.daily ? (
      <p data-testid="practice-quota" className={`text-sm ${styles.muted}`}>
        {t("pr_quota_free", { used: number(Math.min(quota.used, quota.daily)), daily: number(quota.daily) })}{" "}
        <Link href="/planos" className={`font-semibold underline ${styles.accent}`}>{t("pr_quota_upgrade")}</Link>
      </p>
    ) : (
      <p data-testid="practice-quota" className={`text-sm ${styles.muted}`}>{t("pr_unlimited")}</p>
    )
  );

  const categoryLabel = (category) => CATEGORY_INFO[category]?.label || category;
  const categoryIcon = (category) => CATEGORY_INFO[category]?.icon || "📚";

  return (
    <main className="flex-1 bg-[var(--background)] text-[var(--foreground)] transition-colors duration-300">
      <section className={`border-b py-8 ${styles.hero}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">🎯 {t("pr_title")}</h1>
          <p className={`max-w-2xl ${styles.muted}`}>{t("pr_subtitle")}</p>
          {quotaLine}
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {loadError && !session && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 flex flex-wrap items-center gap-3">
            <span>{t("pr_error")}</span>
            <button type="button" onClick={loadOverview} className="font-bold underline">{t("pr_retry")}</button>
          </div>
        )}

        {!session && !overview && !loadError && <p className={styles.muted}>{t("pr_loading")}</p>}

        {!session && overview && (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label={t("pr_title")}>
              <Stat label={t("pr_stat_answered")} value={number(overview.stats.answered)} styles={styles} />
              <Stat
                label={t("pr_stat_accuracy")}
                value={overview.stats.answered ? `${Math.round((overview.stats.correct / overview.stats.answered) * 100)}%` : "—"}
                styles={styles}
              />
              <Stat label={t("pr_stat_today")} value={number(overview.stats.today)} styles={styles} />
              <Stat label={t("pr_stat_errors")} value={number(overview.themes.reduce((sum, theme) => sum + theme.errors, 0))} styles={styles} />
            </section>

            <section aria-labelledby="practice-themes">
              <h2 id="practice-themes" className="text-lg font-extrabold mb-3">{t("pr_themes_title")}</h2>
              {overview.themes.length === 0 ? (
                <p className={`text-sm ${styles.muted}`}>{t("pr_empty")}</p>
              ) : (
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {overview.themes.map((theme) => {
                    const unanswered = theme.total - theme.answered;
                    return (
                      <li key={theme.category} data-testid="practice-theme" className={`rounded-2xl border p-5 ${styles.card}`}>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-extrabold text-base">
                            <span aria-hidden="true">{categoryIcon(theme.category)}</span> {categoryLabel(theme.category)}
                          </h3>
                          <span className={`shrink-0 text-xs font-bold ${styles.muted}`}>{t("pr_theme_questions", { count: number(theme.total) })}</span>
                        </div>
                        <p className={`mt-1 text-sm ${styles.muted}`}>
                          {t("pr_theme_progress", { answered: number(theme.answered), total: number(theme.total) })}
                          {theme.answered > 0 && ` · ${t("pr_theme_accuracy", { percent: Math.round((theme.correct / theme.answered) * 100) })}`}
                        </p>
                        <div className="mt-2 h-2 rounded-full bg-slate-500/20 overflow-hidden" aria-hidden="true">
                          <div className="h-full bg-emerald-500" style={{ width: `${theme.total ? (theme.answered / theme.total) * 100 : 0}%` }} />
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {unanswered > 0 && (
                            <button type="button" onClick={() => startSession(theme.category, "new")} className={`rounded-xl px-4 py-2 text-sm font-bold transition ${styles.primary}`}>
                              {t("pr_mode_new", { count: number(unanswered) })}
                            </button>
                          )}
                          {theme.errors > 0 && (
                            <button type="button" onClick={() => startSession(theme.category, "errors")} className="rounded-xl px-4 py-2 text-sm font-bold transition bg-rose-600 hover:bg-rose-500 text-white">
                              {t("pr_mode_errors", { count: number(theme.errors) })}
                            </button>
                          )}
                          <button type="button" onClick={() => startSession(theme.category, "all")} className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${styles.secondary}`}>
                            {t("pr_mode_all")}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {session && (
          <section aria-labelledby="practice-session" className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${styles.card}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={leaveSession} className={`text-sm font-bold ${styles.accent}`}>{t("pr_back")}</button>
              <p className={`text-sm ${styles.muted}`} data-testid="practice-session-score">
                {t("pr_session", { correct: number(session.correct), answered: number(session.answered) })}
              </p>
            </div>
            <div>
              <h2 id="practice-session" className="text-lg font-extrabold">
                <span aria-hidden="true">{categoryIcon(session.category)}</span> {categoryLabel(session.category)}
              </h2>
              <p className={`text-sm ${styles.muted}`}>
                {t(`pr_mode_name_${session.mode}`)}
                {current?.question && typeof current.left === "number" && ` · ${t("pr_left", { count: number(current.left) })}`}
              </p>
            </div>

            {!current && <p className={styles.muted}>{t("pr_loading")}</p>}

            {current?.failed && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 flex flex-wrap items-center gap-3">
                <span>{t("pr_error")}</span>
                <button type="button" onClick={() => loadNext(session.category, session.mode, session.seen)} className="font-bold underline">{t("pr_retry")}</button>
              </div>
            )}

            {current?.limitReached && (
              <div data-testid="practice-limit" className={`rounded-2xl border p-5 space-y-3 ${styles.note}`}>
                <p className="font-extrabold">{t("pr_limit_title")}</p>
                <p className="text-sm">{t("pr_limit_text", { daily: number(current.quota?.daily ?? quota?.daily ?? 10) })}</p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/planos" className={`rounded-xl px-4 py-2 text-sm font-bold ${styles.primary}`}>{t("pr_see_plans")}</Link>
                  <button type="button" onClick={leaveSession} className={`rounded-xl border px-4 py-2 text-sm font-bold ${styles.secondary}`}>{t("pr_back")}</button>
                </div>
              </div>
            )}

            {current?.done && (
              <div data-testid="practice-done" className={`rounded-2xl border p-5 space-y-3 ${styles.note}`}>
                <p className="font-extrabold">{t("pr_done_title")}</p>
                <p className="text-sm">{t("pr_done_text")}</p>
                <button type="button" onClick={leaveSession} className={`rounded-xl px-4 py-2 text-sm font-bold ${styles.primary}`}>{t("pr_back")}</button>
              </div>
            )}

            {current?.question && (
              <QuestionCard
                question={current.question}
                result={result}
                busy={busy}
                onAnswer={answer}
                styles={styles}
                t={t}
                questionRef={questionRef}
              />
            )}

            {answerError && <p role="alert" className="text-sm text-rose-600">{t("pr_answer_error")}</p>}

            {result && (
              <div className="space-y-3" aria-live="polite">
                <p data-testid="practice-feedback" className={`font-extrabold ${result.isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                  {t(result.isCorrect ? "pr_correct" : "pr_wrong")}
                </p>
                {result.explanation && (
                  <div data-testid="practice-explanation" className={`rounded-xl border px-4 py-3 text-sm ${styles.note}`}>
                    <p className="font-bold mb-1">💡 {t("pr_explanation")}</p>
                    <p className="whitespace-pre-line">{result.explanation}</p>
                  </div>
                )}
                <button
                  type="button"
                  data-testid="practice-next"
                  onClick={() => loadNext(session.category, session.mode, session.seen)}
                  disabled={busy}
                  className={`rounded-xl px-5 py-3 font-bold transition disabled:opacity-60 ${styles.primary}`}
                >
                  {t("pr_next")}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value, styles }) {
  return (
    <div className={`rounded-2xl border p-4 ${styles.card}`}>
      <p className={`text-xs font-bold uppercase tracking-wider ${styles.muted}`}>{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

function QuestionCard({ question, result, busy, onAnswer, styles, t, questionRef }) {
  const isTrueFalse = question.options && !Array.isArray(question.options) && question.options.type === "true_false";
  const choices = isTrueFalse ? [t("pr_true"), t("pr_false")] : (Array.isArray(question.options) ? question.options : []);
  const answered = Boolean(result);

  const toneClass = (index) => {
    if (!answered) return styles.option;
    if (index === result.correctOption) return "bg-emerald-600 border-emerald-500 text-white";
    if (index === result.selectedOption) return "bg-rose-600 border-rose-500 text-white";
    return `${styles.option} opacity-60`;
  };

  return (
    <div className="space-y-4">
      {question.quiz_title && <p className={`text-xs font-semibold uppercase tracking-wider ${styles.muted}`}>{question.quiz_title}</p>}
      <p ref={questionRef} tabIndex={-1} data-testid="practice-question" className="text-lg font-bold leading-snug outline-none whitespace-pre-line">
        {question.question_text}
      </p>
      {question.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.image_url} alt="" className="max-h-72 rounded-xl border object-contain" />
      )}
      <div className={`grid gap-3 ${isTrueFalse ? "grid-cols-2" : "grid-cols-1"}`}>
        {choices.map((choice, index) => {
          if (!isTrueFalse && !String(choice ?? "").trim()) return null;
          return (
            <button
              key={index}
              type="button"
              data-testid="practice-option"
              data-state={answered ? (index === result.correctOption ? "correct" : index === result.selectedOption ? "wrong" : "idle") : "open"}
              disabled={answered || busy}
              onClick={() => onAnswer(index)}
              className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-semibold transition flex items-start gap-3 disabled:cursor-default ${toneClass(index)}`}
            >
              {!isTrueFalse && <span className="font-black shrink-0">{LETTERS[index] || index + 1}.</span>}
              <span className="whitespace-pre-line">{choice}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
