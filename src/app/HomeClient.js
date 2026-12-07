/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/HomeClient.js
 * Objetivo: Conteúdo interativo da Página Inicial (o page.js, no servidor, cuida
 * dos metadados e dos dados estruturados). Foco em jogos ao vivo para o professor,
 * nos 4 temas globais ("theme-classic", "theme-dark", "theme-synthwave", "theme-sepia"):
 * - Hero com chamada para criar sala e entrada rápida por PIN de 6 dígitos;
 * - "Acontecendo agora": próxima batalha da Arena e salas públicas abertas;
 * - Como funciona para o professor, recursos da aula ao vivo, plano grátis,
 *   chamada discreta para cursos e rodapé com links.
 * ============================================================================
 */

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useTheme } from "@/app/components/ThemeProvider";
import { useLanguage } from "@/contexts/LanguageContext";
import { nextArenaBattle } from "@/lib/playerHub";
import { PLAN_LIMITS } from "@/lib/planLimits";

const HOME_THEMES = {
  "theme-classic": {
    mainBg: "bg-slate-50 text-slate-900",
    ambientGlow:
      "bg-[radial-gradient(ellipse_85%_60%_at_50%_-10%,rgba(99,102,241,0.14),transparent)]",
    badge: "bg-indigo-50 border-indigo-200 text-indigo-700",
    card: "bg-white border-slate-200 shadow-xl shadow-slate-200/50 text-slate-900",
    subBox: "bg-slate-50 border-slate-200 text-slate-800",
    pinInput:
      "bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-600",
    btnPrimary:
      "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-500/25",
    btnSecondary:
      "bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300",
    arenaBanner:
      "bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 border-indigo-400/40 text-white shadow-xl",
  },
  "theme-dark": {
    mainBg: "bg-[#070b19] text-slate-100",
    ambientGlow:
      "bg-[radial-gradient(ellipse_85%_60%_at_50%_-10%,rgba(139,92,246,0.2),transparent)]",
    badge: "bg-purple-500/15 border-purple-500/30 text-purple-300",
    card: "bg-slate-900/90 border-slate-800 shadow-2xl shadow-slate-950/60 text-slate-100",
    subBox: "bg-slate-950/80 border-slate-800 text-slate-300",
    pinInput:
      "bg-slate-950 border-slate-700 text-white focus:border-purple-500",
    btnPrimary:
      "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-900/40",
    btnSecondary:
      "bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700",
    arenaBanner:
      "bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-950 border-purple-700/50 text-white shadow-2xl",
  },
  "theme-synthwave": {
    mainBg: "bg-[#03040c] text-cyan-50",
    ambientGlow:
      "bg-[radial-gradient(ellipse_90%_65%_at_50%_-10%,rgba(217,70,239,0.28),rgba(34,211,238,0.14),transparent)]",
    badge:
      "bg-cyan-500/15 border-cyan-400/50 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.25)]",
    card: "bg-[#090d22]/95 border-fuchsia-500/35 shadow-[0_0_30px_rgba(217,70,239,0.15)] text-cyan-50",
    subBox: "bg-[#040612]/90 border-cyan-500/30 text-cyan-100",
    pinInput:
      "bg-[#040612] border-cyan-500/40 text-cyan-100 focus:border-fuchsia-500",
    btnPrimary:
      "bg-gradient-to-r from-fuchsia-600 via-purple-600 to-cyan-500 hover:from-fuchsia-500 hover:to-cyan-400 text-white shadow-[0_0_25px_rgba(217,70,239,0.5)]",
    btnSecondary:
      "bg-[#0b0f26] hover:border-fuchsia-400 text-cyan-100 border border-cyan-500/40",
    arenaBanner:
      "bg-gradient-to-r from-fuchsia-950 via-[#0d1130] to-cyan-950 border-fuchsia-500/50 text-white shadow-[0_0_40px_rgba(217,70,239,0.25)]",
  },
  "theme-sepia": {
    mainBg: "bg-[#f7f3e8] text-[#292524]",
    ambientGlow:
      "bg-[radial-gradient(ellipse_85%_60%_at_50%_-10%,rgba(180,83,9,0.12),transparent)]",
    badge: "bg-amber-900/10 border-amber-700/30 text-amber-900",
    card: "bg-[#fffdf8] border-[#e6dec8] shadow-xl shadow-amber-950/10 text-[#292524]",
    subBox: "bg-[#f3ece0] border-[#dfd5bc] text-[#44403c]",
    pinInput:
      "bg-[#f5efe2] border-[#d6cbb2] text-[#292524] focus:border-amber-700",
    btnPrimary:
      "bg-gradient-to-r from-amber-700 to-orange-600 hover:from-amber-600 hover:to-orange-500 text-white shadow-lg shadow-amber-900/20",
    btnSecondary:
      "bg-[#f3ece0] hover:bg-[#ebe1cf] text-[#292524] border border-[#d6cbb2]",
    arenaBanner:
      "bg-gradient-to-r from-[#452c1e] via-[#5c3a21] to-[#292524] border-amber-500/40 text-amber-50 shadow-xl",
  },
};

const FREE_PLAN = PLAN_LIMITS.free;
const SAO_PAULO = "America/Sao_Paulo";
const GATES_OPEN_MS = 5 * 60 * 1000;
const PUBLIC_ROOMS_REFRESH_MS = 30000;

const dayKey = (date) => date.toLocaleDateString("en-CA", { timeZone: SAO_PAULO });
const battleTime = (date) =>
  date.toLocaleTimeString("pt-BR", { timeZone: SAO_PAULO, hour: "2-digit", minute: "2-digit" });

function countdownLabel(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}h ${minutes}min` : `${minutes}:${seconds}`;
}

// Próxima batalha oficial, calculada só no navegador (evita divergência com o HTML do servidor).
function useNextBattle() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  if (!now) return null;
  const slot = nextArenaBattle(now);
  if (!slot) return null;
  const remaining = slot.getTime() - now.getTime();
  return {
    time: battleTime(slot),
    tomorrow: dayKey(slot) !== dayKey(now),
    remaining,
    open: remaining <= GATES_OPEN_MS,
  };
}

// Salas públicas abertas: só o título do quiz e quantos alunos estão na sala.
// O cliente do Supabase é carregado depois da página, para não pesar na primeira pintura.
function usePublicRooms() {
  const [rooms, setRooms] = useState(null);
  useEffect(() => {
    let active = true;
    let timer = null;
    let latestRequest = 0;
    let inFlight = false;
    const load = async () => {
      // Não empilha consultas e descarta respostas que chegam fora de ordem.
      if (inFlight) return;
      inFlight = true;
      const request = ++latestRequest;
      try {
        const { supabase } = await import("@/lib/supabase");
        const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
          .from("game_sessions")
          .select("id, pin, status, quizzes(title), game_players(count)")
          .eq("is_public", true)
          .in("status", ["AGUARDANDO", "EM_ANDAMENTO"])
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(3);
        if (!active || request !== latestRequest) return;
        setRooms(
          error
            ? []
            : (data ?? []).map((room) => ({
                id: room.id,
                pin: room.pin,
                status: room.status,
                title: room.quizzes?.title || "",
                players: room.game_players?.[0]?.count ?? 0,
              })),
        );
      } catch {
        if (active && request === latestRequest) setRooms([]);
      } finally {
        inFlight = false;
      }
    };
    const first = setTimeout(load, 0);
    timer = setInterval(load, PUBLIC_ROOMS_REFRESH_MS);
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return rooms;
}

const STEPS = [
  { icon: "✍️", title: "landing_step1_title", desc: "landing_step1_desc" },
  { icon: "📺", title: "landing_step2_title", desc: "landing_step2_desc" },
  { icon: "🏆", title: "landing_step3_title", desc: "landing_step3_desc" },
];

const FEATURES = [
  { icon: "☁️", title: "landing_feature_cloud", desc: "landing_feature_cloud_desc" },
  { icon: "🌡️", title: "landing_feature_thermo", desc: "landing_feature_thermo_desc" },
  { icon: "☕", title: "landing_feature_break", desc: "landing_feature_break_desc" },
  { icon: "📊", title: "landing_feature_reports", desc: "landing_feature_reports_desc" },
  { icon: "🤖", title: "landing_feature_ai", desc: "landing_feature_ai_desc" },
  { icon: "🏅", title: "landing_feature_achievements", desc: "landing_feature_achievements_desc" },
];

export default function HomeClient() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const styles = HOME_THEMES[theme] || HOME_THEMES["theme-classic"];
  const battle = useNextBattle();
  const rooms = usePublicRooms();

  const [pinCode, setPinCode] = useState("");

  const handleJoinByPin = (e) => {
    e.preventDefault();
    const cleaned = pinCode.replace(/\D/g, "").slice(0, 6);
    router.push(cleaned ? `/game/play?pin=${cleaned}` : "/game/play");
  };

  const primaryCta = isSignedIn
    ? { href: "/game/host", icon: "🎮", label: t("landing_cta_host") }
    : { href: "/sign-up", icon: "🚀", label: t("landing_cta_signup") };
  const secondaryCta = isSignedIn
    ? { href: "/dashboard", icon: "🏠", label: t("landing_cta_hub") }
    : { href: "/arena", icon: "⚔️", label: t("landing_cta_arena") };

  return (
    <div
      className={`min-h-[calc(100vh-70px)] relative font-sans transition-colors duration-300 ${styles.mainBg}`}
    >
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-500 ${styles.ambientGlow}`}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-6 pt-10 pb-16 space-y-16">
        {/* HERO + ENTRADA POR PIN */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-black uppercase tracking-widest ${styles.badge}`}
            >
              <span aria-hidden="true">⚡</span> {t("landing_badge")}
            </span>

            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.08]">
              {t("landing_headline")}{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500">
                {t("landing_highlight")}
              </span>
            </h1>

            <p className="text-sm md:text-lg opacity-85 max-w-2xl leading-relaxed">
              {t("landing_description")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={primaryCta.href}
                data-testid="home-primary-cta"
                className={`px-7 py-4 rounded-2xl text-xs md:text-sm font-extrabold transition ${styles.btnPrimary}`}
              >
                <span aria-hidden="true">{primaryCta.icon}</span> {primaryCta.label}
              </Link>
              <Link
                href={secondaryCta.href}
                data-testid="home-secondary-cta"
                className={`px-6 py-4 rounded-2xl text-xs md:text-sm font-extrabold transition ${styles.btnSecondary}`}
              >
                <span aria-hidden="true">{secondaryCta.icon}</span> {secondaryCta.label}
              </Link>
            </div>
            {!isSignedIn && (
              <p className="text-xs font-semibold opacity-80"><span aria-hidden="true">✓</span> {t("landing_free_note")}</p>
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleJoinByPin}
              data-testid="home-pin-form"
              className={`border rounded-3xl p-7 md:p-8 space-y-5 ${styles.card}`}
            >
              <div>
                <h2 className="text-2xl font-black"><span aria-hidden="true">🎯</span> {t("landing_pin_title")}</h2>
                <p className="text-sm opacity-80 mt-1">{t("landing_pin_help")}</p>
              </div>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                placeholder="000000"
                aria-label={t("room_pin_code")}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className={`w-full text-center font-mono text-3xl font-black tracking-[0.35em] py-4 px-4 rounded-2xl border outline-none transition ${styles.pinInput}`}
              />

              <button
                type="submit"
                className={`w-full py-4 rounded-2xl text-sm font-extrabold transition cursor-pointer ${styles.btnPrimary}`}
              >
                <span aria-hidden="true">🎮</span> {t("home_join_now")}
              </button>
            </form>
          </div>
        </section>

        {/* ACONTECENDO AGORA */}
        <section aria-labelledby="home-now" className="space-y-5">
          <h2 id="home-now" className="text-2xl md:text-3xl font-black">
            <span aria-hidden="true">🔴</span> {t("landing_now_title")}
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              data-testid="home-next-battle"
              className={`rounded-3xl p-7 border flex flex-col justify-between gap-5 ${styles.arenaBanner}`}
            >
              <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-widest text-amber-300">
                  <span aria-hidden="true">⚔️</span> {t("landing_next_battle")}
                </span>
                <p className="text-3xl md:text-4xl font-black min-h-[2.5rem]">
                  {battle
                    ? t(battle.tomorrow ? "landing_battle_tomorrow" : "landing_battle_at", { time: battle.time })
                    : " "}
                </p>
                <p className="text-sm font-bold text-amber-200 min-h-[1.25rem]">
                  {battle
                    ? battle.open
                      ? t("landing_battle_open")
                      : t("landing_battle_in", { clock: countdownLabel(battle.remaining) })
                    : " "}
                </p>
                <p className="text-sm opacity-90 leading-relaxed">{t("landing_battle_help")}</p>
              </div>
              <Link
                href="/arena"
                className="self-start px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition shadow-lg"
              >
                {t("home_arena_action")} →
              </Link>
            </div>

            <div data-testid="home-public-rooms" className={`rounded-3xl p-7 border space-y-4 ${styles.card}`}>
              <h3 className="text-lg font-black"><span aria-hidden="true">🏫</span> {t("landing_public_rooms")}</h3>
              {rooms === null ? (
                <div className="space-y-3" aria-hidden="true">
                  {[0, 1].map((i) => (
                    <div key={i} className={`h-14 rounded-2xl border animate-pulse ${styles.subBox}`} />
                  ))}
                </div>
              ) : rooms.length ? (
                <ul className="space-y-3">
                  {rooms.map((room) => (
                    <li
                      key={room.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${styles.subBox}`}
                    >
                      <div className="min-w-0">
                        <p className="font-black text-sm truncate">{room.title || t("arena_public_class")}</p>
                        <p className="text-xs opacity-80">
                          {room.status === "EM_ANDAMENTO" ? t("arena_public_running") : t("arena_public_waiting")}
                          {" · "}
                          {t("arena_public_players", { count: room.players })}
                        </p>
                      </div>
                      <Link
                        href={`/game/play?pin=${room.pin}`}
                        className={`shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold transition ${styles.btnPrimary}`}
                      >
                        {t("arena_public_join")}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm opacity-80">{t("landing_public_empty")}</p>
              )}
              <Link href="/arena" className="inline-block text-sm font-extrabold underline underline-offset-4">
                {t("landing_public_more")} →
              </Link>
            </div>
          </div>
        </section>

        {/* COMO FUNCIONA PARA O PROFESSOR */}
        <section id="como-funciona" aria-labelledby="home-steps" className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 id="home-steps" className="text-2xl md:text-3xl font-black">
              {t("landing_teacher_title")}
            </h2>
            <p className="text-sm opacity-80">{t("landing_teacher_intro")}</p>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className={`border rounded-3xl p-6 space-y-3 ${styles.card}`}>
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full grid place-items-center text-sm font-black bg-indigo-600 text-white">
                    {index + 1}
                  </span>
                  <span className="text-2xl" aria-hidden="true">{step.icon}</span>
                </div>
                <h3 className="text-lg font-black">{t(step.title)}</h3>
                <p className="text-sm opacity-80 leading-relaxed">{t(step.desc)}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* RECURSOS */}
        <section id="recursos" aria-labelledby="home-features" className="space-y-6">
          <h2 id="home-features" className="text-2xl md:text-3xl font-black text-center">
            {t("landing_features_title")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feature) => (
              <div key={feature.title} className={`border rounded-3xl p-5 space-y-2 ${styles.card}`}>
                <span className="text-2xl" aria-hidden="true">{feature.icon}</span>
                <h3 className="font-black text-base">{t(feature.title)}</h3>
                <p className="text-sm opacity-80">{t(feature.desc)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* PLANO GRÁTIS */}
        <section
          data-testid="home-plans"
          className={`rounded-3xl p-7 md:p-10 border flex flex-col md:flex-row items-start md:items-center justify-between gap-6 ${styles.card}`}
        >
          <div className="space-y-2 max-w-3xl">
            <h2 className="text-2xl md:text-3xl font-black"><span aria-hidden="true">💎</span> {t("landing_plans_title")}</h2>
            <p className="text-sm md:text-base opacity-85 leading-relaxed">
              {t("landing_plans_desc", {
                quizzes: FREE_PLAN.maxQuizzes,
                rooms: FREE_PLAN.maxLiveRooms,
                players: FREE_PLAN.maxPlayersPerRoom,
              })}
            </p>
          </div>
          <Link
            href="/planos"
            className={`px-7 py-4 rounded-2xl text-sm font-extrabold whitespace-nowrap transition ${styles.btnPrimary}`}
          >
            {t("landing_plans_cta")} →
          </Link>
        </section>

        {/* APRENDER MAIS (discreto) */}
        <section className={`rounded-3xl p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${styles.subBox}`}>
          <div>
            <h2 className="font-black text-base"><span aria-hidden="true">🎓</span> {t("landing_learn_title")}</h2>
            <p className="text-sm opacity-85">{t("landing_learn_desc")}</p>
          </div>
          <Link
            href={isSignedIn ? "/dashboard/courses" : "/sign-up"}
            className={`px-5 py-3 rounded-2xl text-sm font-extrabold whitespace-nowrap transition ${styles.btnSecondary}`}
          >
            {t("landing_learn_cta")}
          </Link>
        </section>
      </div>

      {/* RODAPÉ */}
      <footer className="relative z-10 border-t border-slate-500/20">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div className="col-span-2 md:col-span-2 space-y-2">
            <p className="font-black text-base"><span aria-hidden="true">⚡</span> MenteAfiada</p>
            <p className="opacity-80 max-w-sm">{t("landing_footer_tagline")}</p>
          </div>
          <nav aria-label={t("landing_footer_play")} className="space-y-2">
            <p className="font-black">{t("landing_footer_play")}</p>
            <ul className="space-y-1.5 opacity-85">
              <li><Link href="/game/play" className="hover:underline">{t("landing_footer_pin")}</Link></li>
              <li><Link href="/arena" className="hover:underline">{t("landing_footer_arena")}</Link></li>
              <li><Link href="/planos" className="hover:underline">{t("landing_footer_plans")}</Link></li>
            </ul>
          </nav>
          <nav aria-label={t("landing_footer_account")} className="space-y-2">
            <p className="font-black">{t("landing_footer_account")}</p>
            <ul className="space-y-1.5 opacity-85">
              {isSignedIn ? (
                <>
                  <li><Link href="/dashboard" className="hover:underline">{t("landing_cta_hub")}</Link></li>
                  <li><Link href="/game/host" className="hover:underline">{t("landing_cta_host")}</Link></li>
                </>
              ) : (
                <>
                  <li><Link href="/sign-in" className="hover:underline">{t("landing_footer_signin")}</Link></li>
                  <li><Link href="/sign-up" className="hover:underline">{t("landing_footer_signup")}</Link></li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}
