"use client";

// Central do jogador: o ponto de partida depois do login, com foco em jogar.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/app/components/ThemeProvider";
import { usePixPlan } from "@/lib/usePixPlan";
import { badgeTranslations } from "@/locales/achievementsCopy";

const STYLES = {
  "theme-classic": {
    hero: "bg-gradient-to-r from-indigo-50 via-purple-50 to-white border-slate-200",
    card: "bg-white border-slate-200 shadow-sm",
    muted: "text-slate-500",
    input: "bg-white border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/30",
    primary: "bg-indigo-600 hover:bg-indigo-500 text-white",
    secondary: "bg-white border-slate-300 hover:border-indigo-400 text-slate-800",
    item: "border-slate-100 hover:bg-slate-50",
    accent: "text-indigo-600",
  },
  "theme-dark": {
    hero: "bg-gradient-to-b from-slate-900 to-[#070b19] border-slate-800",
    card: "bg-slate-900/80 border-slate-800",
    muted: "text-slate-400",
    input: "bg-slate-950 border-slate-700 focus:border-purple-500 focus:ring-purple-500/30 text-white",
    primary: "bg-purple-600 hover:bg-purple-500 text-white",
    secondary: "bg-slate-900 border-slate-700 hover:border-purple-500 text-slate-100",
    item: "border-slate-800 hover:bg-slate-800/60",
    accent: "text-purple-400",
  },
  "theme-synthwave": {
    hero: "bg-gradient-to-r from-fuchsia-950/40 via-[#080c1f] to-cyan-950/30 border-fuchsia-500/30",
    card: "bg-[#090d22]/90 border-fuchsia-500/30",
    muted: "text-cyan-100/70",
    input: "bg-[#040612] border-cyan-500/40 focus:border-fuchsia-400 focus:ring-fuchsia-500/30 text-cyan-50",
    primary: "bg-gradient-to-r from-fuchsia-600 to-cyan-500 hover:from-fuchsia-500 hover:to-cyan-400 text-white",
    secondary: "bg-[#090d22] border-cyan-500/40 hover:border-fuchsia-400 text-cyan-100",
    item: "border-fuchsia-500/20 hover:bg-fuchsia-500/10",
    accent: "text-cyan-300",
  },
  "theme-sepia": {
    hero: "bg-gradient-to-r from-[#f5efe2] via-[#fffdf8] to-[#fffdf8] border-[#e6dec8]",
    card: "bg-[#fffdf8] border-[#e6dec8]",
    muted: "text-[#78716c]",
    input: "bg-[#fffdf8] border-[#d6cbb2] focus:border-amber-600 focus:ring-amber-600/30",
    primary: "bg-amber-700 hover:bg-amber-600 text-white",
    secondary: "bg-[#f3ece0] border-[#d6cbb2] hover:border-amber-600 text-[#292524]",
    item: "border-[#efe9d8] hover:bg-[#f5efe2]",
    accent: "text-amber-800",
  },
};

const EDUCATOR_ROLES = ["educator", "teacher", "creator", "creator_pro", "manager", "admin", "owner"];

export default function PlayerHub() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { t, language, locale } = useLanguage();
  const { theme } = useTheme();
  const styles = STYLES[theme] || STYLES["theme-classic"];

  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(false);
  const [badges, setBadges] = useState(null);
  const [pin, setPin] = useState("");

  const role = user?.publicMetadata?.role || "participant";
  const tier = user?.publicMetadata?.plan_tier || "free";
  const plan = usePixPlan(user?.id, role, tier);
  const isEducator = EDUCATOR_ROLES.includes(role) || ["creator_pro", "institutional", "owner"].includes(plan.key);

  useEffect(() => {
    if (!isLoaded || !user) return;
    const controller = new AbortController();
    const options = { cache: "no-store", signal: controller.signal };
    fetch("/api/player/summary", options)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(setSummary)
      .catch((error) => { if (error.name !== "AbortError") setSummaryError(true); });
    fetch("/api/badges", options)
      .then((response) => (response.ok ? response.json() : { badges: [] }))
      .then((data) => setBadges(Array.isArray(data.badges) ? data.badges : []))
      .catch((error) => { if (error.name !== "AbortError") setBadges([]); });
    return () => controller.abort();
  }, [isLoaded, user]);

  const number = (value) => new Intl.NumberFormat(locale).format(value ?? 0);
  const dateTime = (value, options) => new Intl.DateTimeFormat(locale, { timeZone: "America/Sao_Paulo", ...options }).format(new Date(value));
  const badgeTitle = (badge) => badgeTranslations[badge.id]?.[language]?.[0] ?? badge.title;
  const name = user?.firstName || user?.username || t("user_name_fallback");

  const unlocked = (badges ?? []).filter((badge) => badge.unlocked);
  const recentBadges = [...unlocked]
    .sort((a, b) => new Date(b.unlocked_at ?? 0) - new Date(a.unlocked_at ?? 0))
    .slice(0, 3);

  const joinByPin = (event) => {
    event.preventDefault();
    const digits = pin.replace(/\D/g, "");
    router.push(digits ? `/game/play?pin=${digits}` : "/game/play");
  };

  const loadingText = <span className={styles.muted}>{t("hub_loading")}</span>;
  const ranking = summary?.ranking;

  return (
    <main className="flex-1 bg-[var(--background)] text-[var(--foreground)] transition-colors duration-300">
      <section className={`border-b px-4 sm:px-6 py-8 sm:py-10 ${styles.hero}`}>
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("hub_greeting", { name })}</h1>
            <p className={`mt-2 max-w-xl ${styles.muted}`}>{t("hub_subtitle")}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <form onSubmit={joinByPin} className="flex gap-2">
              <label htmlFor="hub-pin" className="sr-only">{t("hub_pin_label")}</label>
              <input
                id="hub-pin"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={pin}
                onChange={(event) => setPin(event.target.value)}
                placeholder={t("hub_pin_placeholder")}
                className={`w-full sm:w-40 rounded-xl border px-4 py-3 text-base font-bold tracking-widest outline-none focus:ring-2 ${styles.input}`}
              />
              <button type="submit" className={`rounded-xl px-5 py-3 font-bold transition ${styles.primary}`}>
                {t("hub_pin_join")}
              </button>
            </form>
            <Link href="/arena" className={`rounded-xl border px-5 py-3 text-center font-bold transition ${styles.secondary}`}>
              ⚔️ {t("hub_go_arena")}
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {summaryError && (
          <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600">
            {t("hub_load_error")}
          </p>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/arena#arena-ranking" className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${styles.card}`}>
            <p className={`text-xs font-bold uppercase tracking-wider ${styles.muted}`}>🏆 {t("hub_ranking_title")}</p>
            <p className="mt-2 text-2xl font-extrabold">
              {!summary ? loadingText : ranking?.position
                ? t("hub_ranking_position", { position: number(ranking.position), players: number(ranking.players) })
                : t("hub_ranking_none")}
            </p>
            <p className={`mt-1 text-sm ${styles.muted}`}>
              {summary && (ranking?.score > 0 ? t("hub_points", { count: number(ranking.score) }) : t("hub_ranking_hint"))}
            </p>
          </Link>

          <Link href="/arena" className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${styles.card}`}>
            <p className={`text-xs font-bold uppercase tracking-wider ${styles.muted}`}>⚔️ {t("hub_battles_title")}</p>
            <p className="mt-2 text-2xl font-extrabold">{summary ? number(summary.arena.battles) : loadingText}</p>
            <p className={`mt-1 text-sm ${styles.muted}`}>{summary && t("hub_podiums", { count: number(summary.arena.podiums) })}</p>
          </Link>

          <Link href="/arena" className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${styles.card}`}>
            <p className={`text-xs font-bold uppercase tracking-wider ${styles.muted}`}>⏰ {t("hub_next_battle")}</p>
            <p className="mt-2 text-2xl font-extrabold capitalize">
              {summary?.nextBattleAt ? dateTime(summary.nextBattleAt, { weekday: "short", hour: "2-digit", minute: "2-digit" }) : summary ? "—" : loadingText}
            </p>
            <p className={`mt-1 text-sm ${styles.muted}`}>{t("hub_next_battle_hint")}</p>
          </Link>

          <Link href="/dashboard/achievements" className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${styles.card}`}>
            <p className={`text-xs font-bold uppercase tracking-wider ${styles.muted}`}>🏅 {t("hub_badges_title")}</p>
            <p className="mt-2 text-2xl font-extrabold">
              {badges ? t("hub_badges_count", { unlocked: number(unlocked.length), total: number(badges.length) }) : loadingText}
            </p>
            <p className={`mt-1 text-sm font-semibold ${styles.accent}`}>{t("hub_see_all")} →</p>
          </Link>
        </section>

        <section aria-labelledby="hub-practice" className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${styles.card}`}>
          <div>
            <h2 id="hub-practice" className="text-lg font-extrabold">🎯 {t("hub_practice_title")}</h2>
            <p className={`mt-1 text-sm ${styles.muted}`}>{t("hub_practice_text")}</p>
          </div>
          <Link href="/dashboard/arena-de-questoes" data-testid="hub-practice-link" className={`shrink-0 rounded-xl px-5 py-3 text-center font-bold transition ${styles.primary}`}>
            {t("hub_practice_go")}
          </Link>
        </section>

        <section aria-labelledby="hub-public-rooms"className={`rounded-2xl border p-5 ${styles.card}`}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="hub-public-rooms" className="text-lg font-extrabold">🧑‍🏫 {t("hub_public_rooms")}</h2>
            <Link href="/arena#arena-public-classes" className={`text-sm font-semibold ${styles.accent}`}>{t("hub_see_all")} →</Link>
          </div>
          {!summary ? <p className="mt-3">{loadingText}</p> : summary.publicRooms.length === 0 ? (
            <p className={`mt-3 text-sm ${styles.muted}`}>{t("hub_public_rooms_empty")}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.publicRooms.map((room) => (
                <li key={room.id} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${styles.item}`}>
                  <div className="min-w-0">
                    <p className="font-bold truncate">{room.title || t("arena_public_class")}</p>
                    <p className={`text-xs ${styles.muted}`}>
                      {t(room.status === "EM_ANDAMENTO" ? "arena_public_running" : "arena_public_waiting")} · {t("arena_public_players", { count: number(room.players) })}
                    </p>
                  </div>
                  <Link href={`/game/play?pin=${room.pin}`} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-bold ${styles.primary}`}>
                    {t("arena_public_join")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section aria-labelledby="hub-recent-battles" className={`rounded-2xl border p-5 ${styles.card}`}>
            <h2 id="hub-recent-battles" className="text-base font-extrabold">⚔️ {t("hub_recent_battles")}</h2>
            {!summary ? <p className="mt-3">{loadingText}</p> : summary.arena.recent.length === 0 ? (
              <p className={`mt-3 text-sm ${styles.muted}`}>{t("hub_recent_battles_empty")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {summary.arena.recent.map((battle) => (
                  <li key={`${battle.pin}-${battle.participated_at}`} className={`rounded-xl border px-3 py-2 text-sm ${styles.item}`}>
                    <p className="font-semibold truncate">{battle.is_podium ? "🥇 " : ""}{battle.quiz_title || t("hub_untitled_quiz")}</p>
                    <p className={`text-xs ${styles.muted}`}>
                      {battle.final_rank ? t("hub_final_rank", { rank: battle.final_rank }) + " · " : ""}
                      {t("hub_points", { count: number(battle.score) })} · {dateTime(battle.participated_at, { dateStyle: "short" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="hub-live-games" className={`rounded-2xl border p-5 ${styles.card}`}>
            <h2 id="hub-live-games" className="text-base font-extrabold">🎮 {t("hub_live_games")}</h2>
            {!summary ? <p className="mt-3">{loadingText}</p> : summary.liveGames.length === 0 ? (
              <p className={`mt-3 text-sm ${styles.muted}`}>{t("hub_live_games_empty")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {summary.liveGames.map((game) => (
                  <li key={`${game.pin}-${game.joinedAt}`} className={`rounded-xl border px-3 py-2 text-sm ${styles.item}`}>
                    <p className="font-semibold truncate">{game.title || t("hub_untitled_quiz")}</p>
                    <p className={`text-xs ${styles.muted}`}>
                      {t("hub_points", { count: number(game.score) })} · {t("hub_correct", { count: number(game.correct) })} · {dateTime(game.joinedAt, { dateStyle: "short" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="hub-recent-badges" className={`rounded-2xl border p-5 ${styles.card}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="hub-recent-badges" className="text-base font-extrabold">🏅 {t("hub_recent_badges")}</h2>
              <Link href="/dashboard/achievements" className={`text-sm font-semibold ${styles.accent}`}>{t("hub_see_all")} →</Link>
            </div>
            {!badges ? <p className="mt-3">{loadingText}</p> : recentBadges.length === 0 ? (
              <p className={`mt-3 text-sm ${styles.muted}`}>{t("hub_recent_badges_empty")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {recentBadges.map((badge) => (
                  <li key={badge.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-sm ${styles.item}`}>
                    <span className="text-2xl" aria-hidden="true">{badge.icon || "🏅"}</span>
                    <span className="font-semibold">{badgeTitle(badge)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section aria-labelledby="hub-teacher" className={`rounded-2xl border p-5 ${styles.card}`}>
            <h2 id="hub-teacher" className="text-base font-extrabold">🧑‍🏫 {t("hub_teacher_title")}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/game/host" className={`rounded-xl px-4 py-2 text-sm font-bold ${styles.primary}`}>🎮 {t("create_live_room")}</Link>
              <Link href="/dashboard/quizzes" className={`rounded-xl border px-4 py-2 text-sm font-bold ${styles.secondary}`}>📝 {t("manage_quizzes")}</Link>
            </div>
          </section>
          <section aria-labelledby="hub-learn" className={`rounded-2xl border p-5 ${styles.card}`}>
            <h2 id="hub-learn" className="text-base font-extrabold">🎓 {t("hub_learn_title")}</h2>
            <p className={`mt-1 text-sm ${styles.muted}`}>{t("hub_learn_text")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/dashboard/courses" className={`rounded-xl border px-4 py-2 text-sm font-bold ${styles.secondary}`}>{t("nav_courses")}</Link>
              {isEducator && (
                <Link href="/dashboard/creator" className={`rounded-xl border px-4 py-2 text-sm font-bold ${styles.secondary}`}>{t("creator_studio")}</Link>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
