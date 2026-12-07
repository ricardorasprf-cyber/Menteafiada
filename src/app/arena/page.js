/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/arena/page.js
 * Objetivo: Painel central da Arena de Batalhas Educacionais integrado ao
 * ThemeProvider global ("theme-classic", "theme-dark", "theme-synthwave")
 * e ao cabeçalho unificado (PlatformHeader):
 * - Liberação antecipada do link e botão de entrada APENAS nos 5 MINUTOS
 *   anteriores a cada horário oficial (14h, 16h, 18h e 20h - Brasília);
 * - Encerramento imediato do link de acesso assim que a contagem regressiva
 *   de 5 minutos termina (exibindo "Inscrições Encerradas • Batalha em Curso");
 * - Estatísticas da temporada mensal, Liga Educacional, Top 10 e Histórico.
 * ============================================================================
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/app/components/ThemeProvider";
import { arenaSeasonCode } from "@/lib/arenaEngine";

const PRE_OPEN_MINUTES = 5; // Janela exclusiva de 5 minutos antes do início oficial
const ARENA_TIME_ZONE = "America/Sao_Paulo";
const brasiliaDate = new Intl.DateTimeFormat("en", {
  timeZone: ARENA_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});
const brasiliaOffset = new Intl.DateTimeFormat("en", {
  timeZone: ARENA_TIME_ZONE,
  timeZoneName: "longOffset",
});

function brasiliaRound(date, dayOffset, hour) {
  const { year, month, day } = Object.fromEntries(
    brasiliaDate.formatToParts(date).map(({ type, value }) => [type, value])
  );
  const sameHourUtc = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + dayOffset, hour));
  const zone = brasiliaOffset.formatToParts(sameHourUtc).find(({ type }) => type === "timeZoneName").value;
  return new Date(sameHourUtc.toISOString().replace("Z", zone.slice(3) || "+00:00"));
}

const ARENA_DASHBOARD_STYLES = {
  "theme-classic": {
    mainBg: "bg-slate-50 text-slate-900",
    seasonBanner:
      "bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 border-indigo-400/40 text-white shadow-xl shadow-indigo-900/15",
    scheduleCardInactive:
      "bg-white border-slate-200 shadow-sm hover:border-indigo-300",
    scheduleCardActive:
      "border-emerald-500 bg-emerald-50/80 shadow-lg shadow-emerald-500/15 ring-2 ring-emerald-500/40 cursor-pointer hover:scale-[1.02]",
    metricCard:
      "bg-white border-slate-200 shadow-md shadow-slate-200/40 text-slate-900",
    panelCard:
      "bg-white border-slate-200 shadow-lg shadow-slate-200/40 text-slate-900",
    rankRowDefault: "bg-slate-50 border-slate-200",
    rankRowUser: "bg-indigo-50 border-indigo-400 shadow-sm",
    tableHeader: "bg-slate-100 text-slate-600 border-slate-200",
    tableRow: "border-slate-100 hover:bg-slate-50",
    footer: "border-slate-200 text-slate-500",
  },
  "theme-dark": {
    mainBg: "bg-[#070b19] text-slate-100",
    seasonBanner:
      "bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-950 border-purple-700/50 text-white shadow-2xl",
    scheduleCardInactive: "bg-slate-900/90 border-slate-800",
    scheduleCardActive:
      "border-emerald-500 bg-emerald-950/20 shadow-lg shadow-emerald-500/10 ring-2 ring-emerald-500/40 cursor-pointer hover:scale-[1.02]",
    metricCard:
      "bg-slate-900/90 border-slate-800 shadow-xl shadow-slate-950/40 text-slate-100",
    panelCard:
      "bg-slate-900/90 border-slate-800 shadow-xl shadow-slate-950/40 text-slate-100",
    rankRowDefault: "bg-slate-950/40 border-slate-800/80",
    rankRowUser: "bg-purple-600/15 border-purple-500/50 shadow-sm",
    tableHeader: "bg-slate-950/60 text-slate-400 border-slate-800",
    tableRow: "border-slate-800/80 hover:bg-slate-800/40",
    footer: "border-slate-800 text-slate-500",
  },
  "theme-synthwave": {
    mainBg: "bg-[#03040c] text-cyan-50",
    seasonBanner:
      "bg-gradient-to-r from-fuchsia-950 via-[#0d1130] to-cyan-950 border-fuchsia-500/50 text-white shadow-[0_0_40px_rgba(217,70,239,0.25)]",
    scheduleCardInactive:
      "bg-[#090d22]/90 border-indigo-500/30 hover:border-cyan-400/50",
    scheduleCardActive:
      "border-cyan-400 bg-cyan-950/30 shadow-[0_0_25px_rgba(34,211,238,0.25)] ring-2 ring-cyan-400/50 cursor-pointer hover:scale-[1.02]",
    metricCard:
      "bg-[#090d22]/90 border-fuchsia-500/30 shadow-[0_0_25px_rgba(192,38,211,0.12)] text-cyan-50",
    panelCard:
      "bg-[#090d22]/95 border-fuchsia-500/35 shadow-[0_0_30px_rgba(192,38,211,0.15)] text-cyan-50",
    rankRowDefault: "bg-[#040612]/80 border-cyan-500/20",
    rankRowUser:
      "bg-fuchsia-500/15 border-fuchsia-400/60 shadow-[0_0_15px_rgba(217,70,239,0.2)]",
    tableHeader: "bg-[#040612] text-cyan-300/80 border-fuchsia-500/25",
    tableRow: "border-indigo-500/20 hover:bg-fuchsia-500/10",
    footer: "border-fuchsia-500/20 text-cyan-200/50",
  },
};

export default function ArenaDashboardPage() {
  const { user, isLoaded } = useUser();
  const { t, locale } = useLanguage();
  const { theme } = useTheme();

  const styles =
    ARENA_DASHBOARD_STYLES[theme] || ARENA_DASHBOARD_STYLES["theme-classic"];

  const currentSeasonCode = arenaSeasonCode();
  const [activeSeason, setActiveSeason] = useState({
    code: currentSeasonCode,
  });
  const [seasons, setSeasons] = useState([]);
  const [selectedSeason, setSelectedSeason] = useState(currentSeasonCode);
  const [userStats, setUserStats] = useState({
    monthlyScore: 0,
    battlesCount: 0,
    podiumsCount: 0,
    averageScore: 0,
    rankPosition: "-",
  });
  const [leaderboard, setLeaderboard] = useState([]);
  const [battleHistory, setBattleHistory] = useState([]);
  const seasonHistory = battleHistory.filter(
    (b) => b.participated_at && arenaSeasonCode(new Date(b.participated_at)) === selectedSeason
  );

  // Top 10 da temporada escolhida (a atual ou uma arquivada)
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("arena_monthly_rankings")
      .select("clerk_id, player_name, monthly_score, last_battle_at")
      .eq("season_code", selectedSeason)
      .order("monthly_score", { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (!cancelled) setLeaderboard(data || []);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSeason]);
  const [loading, setLoading] = useState(true);

  const [publicSessions, setPublicSessions] = useState([]);
  const [publicSessionsError, setPublicSessionsError] = useState(false);
  const [activeRooms, setActiveRooms] = useState([]);
  const [upcomingSchedule, setUpcomingSchedule] = useState([]);
  const [ensuringPreOpen, setEnsuringPreOpen] = useState(false);

  const [nextBattleCountdown, setNextBattleCountdown] = useState({
    targetDate: null,
    roundStart: null,
    formattedTime: "--:--:--",
    isPreOpenWindow: false, // True SOMENTE nos 5 minutos antes do início
    isClosedInProgress: false, // True quando a contagem regressiva de 5 min acabou
    livePin: null,
  });

  // 1. Calcula as próximas batalhas: libera o link 5 min antes e ENCERRA o link quando a contagem acaba
  const calcularProximosHorarios = useCallback((salasAbertas = []) => {
    const horariosFixos = [14, 16, 18, 20];
    const agora = new Date();
    const proximasBatalhas = [];


    let diaOffset = 0;
    let proximaDataAlvo = null;
    let proximoInicio = null;
    let emJanelaPreAbertura = false;
    let rodadaJaIniciadaFechada = false;
    let pinJanelaAtual = null;

    while (proximasBatalhas.length < 4 && diaOffset < 7) {
      for (const hora of horariosFixos) {
        const dataInicioBatalha = brasiliaRound(agora, diaOffset, hora);

        const dataAberturaAntecipada = new Date(
          dataInicioBatalha.getTime() - PRE_OPEN_MINUTES * 60 * 1000
        );
        // Exibe o card informativo da rodada em curso por até 15 min após o início (mas SEM link de entrada)
        const dataFimEstimado = new Date(
          dataInicioBatalha.getTime() + 15 * 60 * 1000
        );

        const estaNaJanela5Min =
          agora >= dataAberturaAntecipada && agora < dataInicioBatalha;
        const jaPassouDoInicio =
          agora >= dataInicioBatalha && agora <= dataFimEstimado;

        const salaAbertaCorrespondente =
          salasAbertas.find((s) => {
            const created = new Date(s.created_at);
            const diffMin =
              Math.abs(dataInicioBatalha.getTime() - created.getTime()) /
              (1000 * 60);
            return diffMin <= 20;
          }) || null;

        if (dataFimEstimado > agora) {
          if (!proximaDataAlvo) {
            proximaDataAlvo = estaNaJanela5Min
              ? dataInicioBatalha
              : dataAberturaAntecipada;
            proximoInicio = dataInicioBatalha;
            emJanelaPreAbertura = estaNaJanela5Min;
            rodadaJaIniciadaFechada = jaPassouDoInicio;
            pinJanelaAtual = estaNaJanela5Min
              ? salaAbertaCorrespondente?.pin || null
              : null;
          }

          // REGRA ESTRITA: Link de entrada disponível APENAS durante a contagem de 5 minutos antes do início
          const podeEntrarAgora = estaNaJanela5Min;

          proximasBatalhas.push({
            id: `${diaOffset}-${hora}`,
            dayOffset: diaOffset,
            startsAt: dataInicioBatalha,
            opensAt: dataAberturaAntecipada,
            remainingSeconds: Math.max(0, Math.floor(((estaNaJanela5Min ? dataInicioBatalha : dataAberturaAntecipada) - agora) / 1000)),
            isDisponivel: podeEntrarAgora,
            isPreOpen: estaNaJanela5Min,
            isEncerradaEmCurso: jaPassouDoInicio,
            pin: podeEntrarAgora ? salaAbertaCorrespondente?.pin || null : null,
          });

          if (proximasBatalhas.length === 4) break;
        }
      }
      diaOffset++;
    }

    setUpcomingSchedule(proximasBatalhas);

    setNextBattleCountdown((prev) => ({
      ...prev,
      targetDate: proximaDataAlvo,
      roundStart: proximoInicio,
      isPreOpenWindow: emJanelaPreAbertura,
      isClosedInProgress: rodadaJaIniciadaFechada,
      livePin: pinJanelaAtual,
    }));
  }, []);

  const userId = user?.id;

  // 2. Carrega salas ativas, temporada, ranking e histórico
  const carregarDadosCompletosArena = useCallback(async () => {
    try {
      setLoading(true);

      const { data: salasAbertas } = await supabase
        .from("game_rooms")
        .select(
          "id, pin, title, status, created_at, quiz_id, quizzes(title, category)"
        )
        .eq("is_arena", true)
        .in("status", ["waiting", "in_progress"])
        .order("created_at", { ascending: false });

      const listaSalas = salasAbertas || [];
      setActiveRooms(listaSalas);
      calcularProximosHorarios(listaSalas);

      // Cada mês tem a sua temporada; as anteriores ficam arquivadas para consulta.
      const { data: seasonRows } = await supabase
        .from("arena_seasons")
        .select("season_code, title, rewards_description")
        .order("season_code", { ascending: false });
      const seasonList = seasonRows || [];
      const seasonCode = arenaSeasonCode();
      const seasonData = seasonList.find((s) => s.season_code === seasonCode);
      setSeasons(
        seasonList.some((s) => s.season_code === seasonCode)
          ? seasonList
          : [{ season_code: seasonCode }, ...seasonList]
      );
      setActiveSeason({
        code: seasonCode,
        title: seasonData?.title,
        rewards: seasonData?.rewards_description,
      });

      const { data: rankingData } = await supabase
        .from("arena_monthly_rankings")
        .select("clerk_id, player_name, monthly_score, last_battle_at")
        .eq("season_code", seasonCode)
        .order("monthly_score", { ascending: false })
        .limit(10);

      const topRank = rankingData || [];

      if (userId) {
        const userRankIndex = topRank.findIndex((r) => r.clerk_id === userId);
        const userPosition =
          userRankIndex >= 0 ? `#${userRankIndex + 1}` : "Top 20+";

        const userRankingRecord = topRank.find((r) => r.clerk_id === userId);
        const monthlyScore = userRankingRecord?.monthly_score || 0;

        const { data: userHistory } = await supabase
          .from("arena_participants_history")
          .select(
            "id, pin, quiz_title, score, final_rank, is_podium, participated_at"
          )
          .eq("clerk_id", userId)
          .order("participated_at", { ascending: false });

        const history = userHistory || [];
        setBattleHistory(history);

        const battles = history.length;
        const podiums = history.filter((h) => h.is_podium).length;
        const totalSessionPoints = history.reduce(
          (acc, h) => acc + (h.score || 0),
          0
        );
        const avg = battles > 0 ? Math.round(totalSessionPoints / battles) : 0;

        setUserStats({
          monthlyScore: monthlyScore > 0 ? monthlyScore : totalSessionPoints,
          battlesCount: battles,
          podiumsCount: podiums,
          averageScore: avg,
          rankPosition: userPosition,
        });
      }
    } catch (err) {
      console.error("[Arena Dashboard] Erro ao carregar dados:", err);
    } finally {
      setLoading(false);
    }
  }, [userId, calcularProximosHorarios]);

  const garantirSalaPreAbertura = useCallback(async () => {
    if (ensuringPreOpen) return;
    setEnsuringPreOpen(true);
    try {
      const res = await fetch("/api/cron/arena-battle?preopen=1");
      if (res.ok) {
        await carregarDadosCompletosArena();
      }
    } catch (err) {
      console.warn("[Arena Pre-Open] Aviso:", err);
    } finally {
      setEnsuringPreOpen(false);
    }
  }, [ensuringPreOpen, carregarDadosCompletosArena]);

  // 3. Temporizador por segundo: libera o link nos 5 min anteriores e encerra ao zerar
  useEffect(() => {
    const timer = setInterval(() => {
      calcularProximosHorarios(activeRooms);

      if (
        nextBattleCountdown.isPreOpenWindow &&
        !nextBattleCountdown.livePin &&
        !loading &&
        !ensuringPreOpen
      ) {
        garantirSalaPreAbertura();
      }

      if (!nextBattleCountdown.targetDate) {
        return;
      }

      const agora = new Date().getTime();
      const distancia =
        new Date(nextBattleCountdown.targetDate).getTime() - agora;

      if (distancia <= 0) {
        setNextBattleCountdown((prev) => ({
          ...prev,
          formattedTime: "00:00:00",
        }));
      } else {
        const h = Math.floor(distancia / (1000 * 60 * 60));
        const m = Math.floor((distancia % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((distancia % (1000 * 60)) / 1000);

        const hh = h < 10 ? `0${h}` : h;
        const mm = m < 10 ? `0${m}` : m;
        const ss = s < 10 ? `0${s}` : s;

        setNextBattleCountdown((prev) => ({
          ...prev,
          formattedTime: `${hh}:${mm}:${ss}`,
        }));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [
    activeRooms,
    nextBattleCountdown.targetDate,
    nextBattleCountdown.isPreOpenWindow,
    nextBattleCountdown.livePin,
    loading,
    ensuringPreOpen,
    calcularProximosHorarios,
    garantirSalaPreAbertura,
  ]);

  useEffect(() => {
    if (!isLoaded) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) carregarDadosCompletosArena();
    });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, carregarDadosCompletosArena]);

  useEffect(() => {
    const channel = supabase
      .channel("arena-dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "game_rooms" },
        () => carregarDadosCompletosArena()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [carregarDadosCompletosArena]);

  // Salas ao vivo que os professores marcaram como "Listar na Arena Pública".
  // Salas abandonadas (abertas há mais de 12 horas) ficam fora da lista.
  useEffect(() => {
    let active = true;
    let latestRequest = 0;

    const loadPublicSessions = async () => {
      const request = ++latestRequest;
      const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("game_sessions")
        .select("id, pin, status, created_at, quizzes(title, category), game_players(count)")
        .eq("is_public", true)
        .in("status", ["AGUARDANDO", "EM_ANDAMENTO"])
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(30);

      if (!active || request !== latestRequest) return;
      setPublicSessionsError(Boolean(error));
      setPublicSessions((data ?? []).map((s) => ({ ...s, players: s.game_players?.[0]?.count ?? 0 })));
    };

    const initialLoad = setTimeout(loadPublicSessions, 0);
    const refresh = setInterval(loadPublicSessions, 15000);
    const channel = supabase
      .channel("arena-public-teacher-sessions")
      .on("postgres_changes", { event: "*", schema: "public", table: "game_sessions" }, loadPublicSessions)
      .subscribe();

    return () => {
      active = false;
      clearTimeout(initialLoad);
      clearInterval(refresh);
      void supabase.removeChannel(channel);
    };
  }, []);

  const calcularLiga = (pontos) => {
    if (pontos >= 6000)
      return {
        nome: "arena_diamond",
        badge: "💎",
        cor: "text-cyan-400 border-cyan-500/30 bg-cyan-500/10",
      };
    if (pontos >= 3000)
      return {
        nome: "arena_gold",
        badge: "🥇",
        cor: "text-amber-400 border-amber-500/30 bg-amber-500/10",
      };
    if (pontos >= 1000)
      return {
        nome: "arena_silver",
        badge: "🥈",
        cor: "text-slate-300 border-slate-400/30 bg-slate-400/10",
      };
    return {
      nome: "arena_bronze",
      badge: "🥉",
      cor: "text-amber-600 border-amber-700/30 bg-amber-700/10",
    };
  };

  const ligaAtual = calcularLiga(userStats.monthlyScore);

  const formatarData = (isoDate) => {
    if (!isoDate) return "—";
    const d = new Date(isoDate);
    return d.toLocaleString(locale, {
      timeZone: ARENA_TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatTime = (date) => date?.toLocaleTimeString(locale, {
    timeZone: ARENA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }) || "14:00";
  const formatNumber = (number) => Number(number || 0).toLocaleString(locale);
  const roundTime = { time: formatTime(nextBattleCountdown.roundStart) };

  function formatRoundStatus(round) {
    const minutes = Math.floor(round.remainingSeconds / 60);
    if (round.isPreOpen) {
      const seconds = String(round.remainingSeconds % 60).padStart(2, "0");
      return t("arena_open_countdown", { minutes, seconds });
    }
    if (round.isEncerradaEmCurso) return t("arena_running_closed");
    const hours = Math.floor(minutes / 60);
    return t(hours ? "arena_opens_hours" : "arena_opens_minutes", {
      time: formatTime(round.opensAt), hours, minutes: minutes % 60,
    });
  }

  return (
    <div
      className={`min-h-[calc(100vh-70px)] font-sans transition-colors duration-300 flex flex-col justify-between ${styles.mainBg}`}
    >
      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full space-y-8">
        {/* Banner com Contador Regressivo Central para a Próxima Batalha */}
        <div
          className={`border p-6 md:p-8 rounded-3xl relative overflow-hidden transition-all duration-300 ${styles.seasonBanner}`}
        >
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider shadow">
                  {t("arena_active_season")}
                </span>
                <span className="bg-white/10 text-purple-200 text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-white/20">
                  {activeSeason.code}
                </span>
              </div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight">
                {activeSeason.title || t("arena_season", { season: activeSeason.code })}
              </h1>
              <p className="text-xs md:text-sm text-purple-200/90 leading-relaxed">
                {t("arena_season_intro")} {activeSeason.rewards || t(activeSeason.title ? "arena_badge_rewards" : "arena_season_rewards")}
              </p>
            </div>

            {/* Painel de Contagem Regressiva / Acesso Exclusivo nos 5 Minutos Anteriores */}
            <div className="bg-slate-950/75 border border-purple-500/40 p-5 rounded-2xl w-full md:w-auto flex-shrink-0 space-y-3 backdrop-blur-md shadow-inner text-center md:text-right">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  {nextBattleCountdown.isPreOpenWindow
                    ? t("arena_gates_close")
                    : nextBattleCountdown.isClosedInProgress
                    ? t("arena_round_running", roundTime)
                    : t("arena_open_at", roundTime)}
                </span>
                <span
                  className={`text-2xl md:text-3xl font-mono font-black tracking-widest ${
                    nextBattleCountdown.isPreOpenWindow
                      ? "text-emerald-400 animate-pulse"
                      : nextBattleCountdown.isClosedInProgress
                      ? "text-rose-400"
                      : "text-white"
                  }`}
                >
                  {nextBattleCountdown.isClosedInProgress
                    ? t("arena_closed")
                    : nextBattleCountdown.formattedTime}
                </span>
              </div>

              {nextBattleCountdown.isPreOpenWindow &&
              nextBattleCountdown.livePin ? (
                <Link
                  href={`/arena/${nextBattleCountdown.livePin}`}
                  className="inline-flex items-center justify-center gap-2 w-full px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/25 transition transform hover:scale-105 cursor-pointer"
                >
                  <span>⚔️</span> {t("arena_enter_pin", { pin: nextBattleCountdown.livePin })}
                </Link>
              ) : nextBattleCountdown.isPreOpenWindow ? (
                <button
                  type="button"
                  onClick={garantirSalaPreAbertura}
                  disabled={ensuringPreOpen}
                  className="inline-flex items-center justify-center gap-2 w-full px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 font-black text-xs rounded-xl shadow-lg transition cursor-pointer"
                >
                  <span>🚀</span>{" "}
                  {ensuringPreOpen
                    ? t("arena_preparing_room")
                    : t("arena_open_room")}
                </button>
              ) : nextBattleCountdown.isClosedInProgress ? (
                <p className="text-[11px] text-rose-300 max-w-xs font-semibold">
                  🔒 {t("arena_access_closed")}
                </p>
              ) : (
                <p className="text-[11px] text-slate-300 max-w-xs">
                  {t("arena_access_window")}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SEÇÃO: CRONOGRAMA OFICIAL DAS RODADAS (ABRE 5 MIN ANTES E FECHA NO INÍCIO) */}
        {/* ========================================================================= */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              <span>📅</span> {t("arena_official_rounds")}
            </h2>
            <span className="text-xs font-semibold opacity-65">
              {t("arena_brasilia_schedule")}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcomingSchedule.map((horario) => {
              const estaAtiva = horario.isDisponivel && !!horario.pin;
              const linkDestino = estaAtiva ? `/arena/${horario.pin}` : null;
              const roundHour = formatTime(horario.startsAt);
              const dayLabel = horario.dayOffset === 0
                ? t("arena_today")
                : horario.dayOffset === 1
                  ? t("arena_tomorrow")
                  : horario.startsAt.toLocaleDateString(locale, {
                    timeZone: ARENA_TIME_ZONE, weekday: "short", day: "2-digit", month: "2-digit",
                  });

              const cardContent = (
                <div
                  className={`p-5 rounded-3xl border flex flex-col justify-between h-48 transition-all ${
                    horario.isDisponivel
                      ? styles.scheduleCardActive
                      : styles.scheduleCardInactive
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                          horario.isDisponivel
                            ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30 animate-pulse"
                            : horario.isEncerradaEmCurso
                            ? "bg-rose-500/15 text-rose-500 border-rose-500/30"
                            : "bg-purple-500/10 text-purple-500 border-purple-500/20"
                        }`}
                      >
                        {horario.isPreOpen
                          ? `🟢 ${t("arena_open_five")}`
                          : horario.isEncerradaEmCurso
                          ? `🔒 ${t("arena_closed")}`
                          : dayLabel}
                      </span>
                      <span className="font-mono font-black text-lg text-amber-500">
                        {roundHour}
                      </span>
                    </div>

                    <div className="pt-3">
                      <p className="text-xs font-extrabold truncate">
                        {t("arena_round_at", { time: roundHour })}
                      </p>
                      <span className="text-[10px] opacity-70 block mt-0.5">
                        {t("arena_round_desc")}
                      </span>
                    </div>
                  </div>

                  <div>
                    {estaAtiva ? (
                      <div className="w-full py-2 bg-gradient-to-r from-emerald-500 to-green-600 text-slate-950 font-black text-xs rounded-xl text-center shadow">
                        ⚔️ {t("arena_enter_pin", { pin: horario.pin })}
                      </div>
                    ) : horario.isDisponivel ? (
                      <button
                        type="button"
                        onClick={garantirSalaPreAbertura}
                        className="w-full py-2 bg-gradient-to-r from-emerald-500 to-green-600 text-slate-950 font-black text-xs rounded-xl text-center shadow cursor-pointer"
                      >
                        🚀 {t("arena_open_room")}
                      </button>
                    ) : horario.isEncerradaEmCurso ? (
                      <span className="text-[11px] text-rose-500 font-bold flex items-center gap-1.5">
                        <span>🔒</span> {formatRoundStatus(horario)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-500 font-semibold flex items-center gap-1.5">
                        <span>⏳</span> {formatRoundStatus(horario)}
                      </span>
                    )}
                  </div>
                </div>
              );

              return linkDestino ? (
                <Link key={horario.id} href={linkDestino} className="block">
                  {cardContent}
                </Link>
              ) : (
                <div key={horario.id}>{cardContent}</div>
              );
            })}
          </div>
        </div>

        {/* Salas públicas ao vivo criadas por professores */}
        <section aria-labelledby="arena-public-classes" className="space-y-3">
          <h2 id="arena-public-classes" className="scroll-mt-24 text-lg font-extrabold">
            🧑‍🏫 {t("arena_public_classes")}
          </h2>
          {publicSessionsError ? (
            <p role="status" className="text-sm">{t("arena_public_classes_error")}</p>
          ) : publicSessions.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {publicSessions.map(({ id, pin, status, quizzes, players }) => (
                <li key={id}>
                  <Link
                    href={`/game/play?pin=${encodeURIComponent(pin)}`}
                    className={`flex h-full flex-col gap-2 rounded-2xl border p-4 transition hover:shadow-md focus-visible:outline-2 ${styles.metricCard}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                          status === "AGUARDANDO" ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"
                        }`}
                      >
                        {t(status === "AGUARDANDO" ? "arena_public_waiting" : "arena_public_running")}
                      </span>
                      <span className="font-mono text-sm font-bold">PIN {pin}</span>
                    </span>
                    <span className="font-bold leading-snug break-words">
                      {quizzes?.title || t("arena_public_class")}
                    </span>
                    <span className="text-xs opacity-70">
                      {[quizzes?.category, t("arena_public_players", { count: players })].filter(Boolean).join(" • ")}
                    </span>
                    <span className="mt-auto text-sm font-extrabold text-purple-500">{t("arena_public_join")} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-75">{t("arena_public_classes_empty")}</p>
          )}
        </section>

        {/* Grade de Métricas Pessoais do Competidor */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className={`p-5 rounded-2xl border space-y-1 ${styles.metricCard}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
              {t("arena_month_points")}
            </span>
            <p className="text-2xl md:text-3xl font-mono font-black text-purple-500">
              {loading ? "..." : formatNumber(userStats.monthlyScore)}
            </p>
            <span className="text-[11px] opacity-70 block">
              {t("arena_exclusive_points")}
            </span>
          </div>

          <div className={`p-5 rounded-2xl border space-y-1 ${styles.metricCard}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
              {t("arena_current_league")}
            </span>
            <div className="flex items-center gap-1.5 pt-0.5">
              <span className="text-2xl">{ligaAtual.badge}</span>
              <span
                className={`font-extrabold px-2 py-0.5 rounded-lg border text-xs ${ligaAtual.cor}`}
              >
                {t(ligaAtual.nome)}
              </span>
            </div>
            <span className="text-[11px] opacity-70 block">
              {t("arena_season", { season: activeSeason.code })}
            </span>
          </div>

          <div className={`p-5 rounded-2xl border space-y-1 ${styles.metricCard}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
              {t("arena_overall_rank")}
            </span>
            <p className="text-2xl md:text-3xl font-mono font-black text-amber-500">
              {loading ? "..." : userStats.rankPosition}
            </p>
            <span className="text-[11px] opacity-70 block">
              {t("arena_this_season")}
            </span>
          </div>

          <div className={`p-5 rounded-2xl border space-y-1 ${styles.metricCard}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
              {t("arena_battles")}
            </span>
            <p className="text-2xl md:text-3xl font-mono font-black">
              {loading ? "..." : formatNumber(userStats.battlesCount)}
            </p>
            <span className="text-[11px] opacity-70 block">
              {t("arena_matches_played")}
            </span>
          </div>

          <div
            className={`p-5 rounded-2xl border col-span-2 md:col-span-1 space-y-1 ${styles.metricCard}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 block">
              {t("arena_podiums")}
            </span>
            <p className="text-2xl md:text-3xl font-mono font-black text-emerald-500">
              {loading ? "..." : formatNumber(userStats.podiumsCount)}
            </p>
            <span className="text-[11px] opacity-70 block">{t("arena_trophies")}</span>
          </div>
        </div>

        {/* Tabela de Líderes + Histórico */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className={`lg:col-span-5 p-6 rounded-3xl border space-y-4 ${styles.panelCard}`}>
            <div className="flex items-center justify-between border-b pb-3 border-inherit">
              <h2 id="arena-ranking" className="scroll-mt-24 text-base font-extrabold flex items-center gap-2">
                <span>🏆</span> {t("arena_season_top10")}
              </h2>
              <select
                aria-label={t("arena_season_select")}
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                className="text-[11px] font-semibold rounded-lg border px-2 py-1 bg-transparent"
              >
                {seasons.map((s) => (
                  <option key={s.season_code} value={s.season_code}>
                    {s.season_code === currentSeasonCode
                      ? t("arena_season_current", { season: s.season_code })
                      : t("arena_season", { season: s.season_code })}
                  </option>
                ))}
              </select>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-xs opacity-50 py-8 text-center">
                {loading
                  ? t("arena_loading_ranking")
                  : t("arena_empty_ranking")}
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((comp, idx) => {
                  const isUser = user?.id && comp.clerk_id === user.id;
                  const medal = ["🥇", "🥈", "🥉"][idx];

                  return (
                    <div
                      key={comp.clerk_id || idx}
                      className={`p-3 rounded-2xl flex items-center justify-between border transition ${
                        isUser ? styles.rankRowUser : styles.rankRowDefault
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-black text-xs w-10 text-center text-amber-500">
                          {medal && `${medal} `}#{formatNumber(idx + 1)}
                        </span>
                        <div>
                          <p className="text-xs font-bold truncate max-w-[150px]">
                            {comp.player_name} {isUser && t("arena_you")}
                          </p>
                          <span className="text-[10px] opacity-60">
                            {formatarData(comp.last_battle_at)}
                          </span>
                        </div>
                      </div>

                      <span className="font-mono text-xs font-black text-purple-500">
                        {t("arena_score_points", { score: formatNumber(comp.monthly_score) })}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={`lg:col-span-7 p-6 rounded-3xl border space-y-4 ${styles.panelCard}`}>
            <div className="flex items-center justify-between border-b pb-3 border-inherit">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <span>📜</span> {t("arena_history")}
              </h2>
              <span className="text-[11px] font-semibold opacity-60">
                {t("arena_history_count", { count: formatNumber(seasonHistory.length) })}
              </span>
            </div>

            {seasonHistory.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <span className="text-4xl block">⚔️</span>
                <p className="text-xs font-bold opacity-75">
                  {t("arena_empty_history")}
                </p>
                <p className="text-[11px] opacity-50 max-w-sm mx-auto">
                  {t("arena_history_help")}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr
                      className={`border-b text-[10px] uppercase font-bold tracking-wider ${styles.tableHeader}`}
                    >
                      <th className="py-2.5 px-3">{t("arena_datetime")}</th>
                      <th className="py-2.5 px-3">{t("arena_quiz")}</th>
                      <th className="py-2.5 px-3 text-center">PIN</th>
                      <th className="py-2.5 px-3 text-center">{t("arena_rank")}</th>
                      <th className="py-2.5 px-3 text-right">{t("points")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seasonHistory.map((b) => (
                      <tr
                        key={b.id}
                        className={`border-b transition ${styles.tableRow}`}
                      >
                        <td className="py-3 px-3 font-mono opacity-80 whitespace-nowrap">
                          {formatarData(b.participated_at)}
                        </td>
                        <td className="py-3 px-3 font-semibold truncate max-w-[200px]">
                          {b.quiz_title || t("arena_battle")}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-amber-500">
                          {b.pin}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {b.final_rank ? (
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                b.final_rank === 1
                                  ? "bg-amber-400 text-slate-950 font-black shadow-sm"
                                  : b.final_rank <= 3
                                  ? "bg-purple-500/20 text-purple-400"
                                  : "opacity-70"
                              }`}
                            >
                              #{formatNumber(b.final_rank)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-purple-500">
                          +{t("arena_score_points", { score: formatNumber(b.score) })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer
        className={`max-w-7xl w-full mx-auto text-center border-t py-4 px-6 ${styles.footer}`}
      >
        <p className="text-[11px] font-medium">
          MenteAfiada © 2026 • {t("arena_footer")}
        </p>
      </footer>
    </div>
  );
}
