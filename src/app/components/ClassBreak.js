/**
 * Intervalo da turma: o professor escolhe os minutos e uma rádio (ou sem som);
 * a tela do professor mostra a contagem regressiva e toca a rádio, e os alunos
 * veem "Intervalo — voltamos em mm:ss". Ao terminar, o som para sozinho.
 * Comunicação em tempo real pelo canal da sala, como a nuvem e o termômetro.
 * O professor reenvia o tempo restante a cada 10 s: quem entra ou reconecta no meio vê o intervalo.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/lib/supabase";
import {
  BREAK_MAX_MINUTES,
  BREAK_MINUTE_PRESETS,
  BREAK_STATIONS,
  clampBreakMinutes,
  findBreakStation,
  formatBreakClock,
} from "@/lib/breakStations";

const SYNC_INTERVAL_MS = 10_000;
const NO_SOUND = "none";

// Toca a rádio num elemento <audio>; playlists HLS usam hls.js quando o navegador não toca sozinho.
async function startRadio(audio, station) {
  if (station.type === "hls" && !audio.canPlayType("application/vnd.apple.mpegurl")) {
    const { default: Hls } = await import("hls.js");
    if (!Hls.isSupported()) throw new Error("hls_unsupported");
    const hls = new Hls({ lowLatencyMode: false });
    hls.loadSource(station.url);
    hls.attachMedia(audio);
    await audio.play();
    return hls;
  }
  audio.src = station.url;
  await audio.play();
  return null;
}

function stopRadio(audio, hls) {
  hls?.destroy();
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
}

export default function ClassBreak({ sessionId, isHost = false, isOpen = false, onClose }) {
  const { t } = useLanguage();
  const [minutes, setMinutes] = useState(BREAK_MINUTE_PRESETS[1]);
  const [stationId, setStationId] = useState(BREAK_STATIONS[0].id);
  // Intervalo em curso: fim no relógio deste aparelho (o tempo chega como "restante", sem depender do relógio do outro).
  const [activeBreak, setActiveBreak] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [radioError, setRadioError] = useState(false);
  const [radioLoading, setRadioLoading] = useState(false);

  const channelRef = useRef(null);
  const audioRef = useRef(null);
  const hlsRef = useRef(null);
  const activeRef = useRef(null);

  const send = useCallback((event, payload = {}) => {
    channelRef.current?.send({ type: "broadcast", event, payload }).catch(() => {});
  }, []);

  const silence = useCallback(() => {
    stopRadio(audioRef.current, hlsRef.current);
    hlsRef.current = null;
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const channel = supabase.channel(`class-break-${sessionId}`, { config: { broadcast: { self: false } } });
    if (!isHost) {
      const apply = ({ payload }) => {
        const remaining = Number(payload?.remainingMs);
        if (!Number.isFinite(remaining) || remaining <= 0) return;
        setFinished(false);
        setActiveBreak({ endsAt: Date.now() + remaining, stationName: payload.stationName ?? null });
      };
      channel
        .on("broadcast", { event: "break_start" }, apply)
        .on("broadcast", { event: "break_sync" }, apply)
        .on("broadcast", { event: "break_end" }, () => setActiveBreak(null));
    }
    channel.subscribe();
    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [sessionId, isHost]);

  useEffect(() => {
    activeRef.current = activeBreak;
  }, [activeBreak]);

  // Relógio da contagem e fim automático.
  useEffect(() => {
    if (!activeBreak) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= activeBreak.endsAt) {
        setActiveBreak(null);
        if (isHost) {
          silence();
          send("break_end");
          setFinished(true);
        }
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [activeBreak, isHost, send, silence]);

  // Professor reenvia o tempo restante para quem entrou ou reconectou durante o intervalo.
  useEffect(() => {
    if (!isHost || !activeBreak) return;
    const timer = setInterval(() => {
      const current = activeRef.current;
      if (current) send("break_sync", { remainingMs: current.endsAt - Date.now(), stationName: current.stationName });
    }, SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isHost, activeBreak, send]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Sair da tela do professor encerra o som e avisa os alunos.
  useEffect(() => () => {
    if (isHost && activeRef.current) send("break_end");
    stopRadio(audioRef.current, hlsRef.current);
  }, [isHost, send]);

  const startBreak = async (event) => {
    event.preventDefault();
    const total = clampBreakMinutes(minutes) * 60_000;
    const station = stationId === NO_SOUND ? null : findBreakStation(stationId);
    const next = { endsAt: Date.now() + total, stationName: station?.name ?? null };
    setFinished(false);
    setRadioError(false);
    setActiveBreak(next);
    send("break_start", { remainingMs: total, stationName: next.stationName });
    if (station && audioRef.current) {
      setRadioLoading(true);
      try {
        hlsRef.current = await startRadio(audioRef.current, station);
      } catch {
        setRadioError(true);
      } finally {
        setRadioLoading(false);
      }
    }
  };

  const addMinute = () => {
    setActiveBreak((current) => {
      if (!current) return current;
      const next = { ...current, endsAt: Math.min(current.endsAt + 60_000, Date.now() + BREAK_MAX_MINUTES * 60_000) };
      send("break_sync", { remainingMs: next.endsAt - Date.now(), stationName: next.stationName });
      return next;
    });
  };

  const endBreak = () => {
    silence();
    setActiveBreak(null);
    send("break_end");
    setFinished(false);
    onClose?.();
  };

  const closeFinished = () => {
    setFinished(false);
    onClose?.();
  };

  const remaining = activeBreak ? activeBreak.endsAt - now : 0;
  const audioElement = isHost ? <audio ref={audioRef} preload="none" className="hidden" /> : null;

  // Aluno: aviso por cima da partida enquanto durar o intervalo.
  if (!isHost) {
    if (!activeBreak || remaining <= 0) return null;
    return (
      <div role="status" aria-live="polite" className="fixed inset-0 z-[997] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-sm w-full p-8 text-center shadow-2xl space-y-3">
          <p className="text-5xl" aria-hidden="true">☕</p>
          <h2 className="text-2xl font-black">{t("break_title")}</h2>
          <p className="text-sm opacity-75">{t("break_student_back_in")}</p>
          <p className="text-6xl font-black tabular-nums tracking-tight">{formatBreakClock(remaining)}</p>
          {activeBreak.stationName && <p className="text-xs opacity-60">🎵 {activeBreak.stationName}</p>}
        </div>
      </div>
    );
  }

  // Professor: contagem em tela cheia (projetor) com controles do som.
  if (activeBreak && remaining > 0) {
    return (
      <div className="fixed inset-0 z-[998] flex items-center justify-center bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 p-4 text-white">
        {audioElement}
        <div className="w-full max-w-2xl text-center space-y-6">
          <p className="text-6xl" aria-hidden="true">☕</p>
          <h2 className="text-3xl md:text-4xl font-black">{t("break_title")}</h2>
          <p className="text-[22vw] md:text-[10rem] leading-none font-black tabular-nums tracking-tight" aria-live="off">
            {formatBreakClock(remaining)}
          </p>
          <p className="text-sm text-white/70">{t("break_students_see")}</p>
          {activeBreak.stationName && (
            <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
              <span className="font-bold">🎵 {activeBreak.stationName}</span>
              {radioLoading && <span className="text-xs text-white/70">{t("break_radio_loading")}</span>}
              <button
                type="button"
                onClick={() => setMuted((value) => !value)}
                aria-pressed={muted}
                className="rounded-lg border border-white/20 px-3 py-1 text-xs font-bold hover:bg-white/10"
              >
                {muted ? `🔇 ${t("break_unmute")}` : `🔊 ${t("break_mute")}`}
              </button>
              <label className="flex items-center gap-2 text-xs">
                <span className="sr-only">{t("break_volume")}</span>
                <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
              </label>
              {radioError && <p role="alert" className="w-full text-xs text-amber-300">{t("break_radio_error")}</p>}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={addMinute} className="rounded-xl border border-white/25 px-5 py-3 font-bold hover:bg-white/10">
              ⏱️ {t("break_add_minute")}
            </button>
            <button type="button" onClick={endBreak} className="rounded-xl bg-rose-500 px-5 py-3 font-bold hover:bg-rose-400">
              {t("break_end")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="fixed inset-0 z-[998] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
        {audioElement}
        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-sm w-full p-8 text-center shadow-2xl space-y-4">
          <p className="text-5xl" aria-hidden="true">🔔</p>
          <h2 className="text-2xl font-black">{t("break_over")}</h2>
          <button type="button" onClick={closeFinished} className="rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white hover:bg-indigo-500">
            {t("break_back_to_class")}
          </button>
        </div>
      </div>
    );
  }

  if (!isOpen) return audioElement;

  return (
    <div className="fixed inset-0 z-[998] flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="class-break-title">
      {audioElement}
      <form onSubmit={startBreak} className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-sky-500 bg-sky-500/10 px-2.5 py-0.5 rounded-full border border-sky-500/30">
              ☕ {t("break_title")}
            </span>
            <h2 id="class-break-title" className="text-xl font-black mt-1.5">{t("break_setup_title")}</h2>
          </div>
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/30 text-xs font-bold cursor-pointer">
            {t("host_close")} ✕
          </button>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold opacity-80 mb-1.5">{t("break_minutes")}</legend>
          <div className="flex flex-wrap items-center gap-2">
            {BREAK_MINUTE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={Number(minutes) === preset}
                onClick={() => setMinutes(preset)}
                className={`rounded-xl border px-4 py-2 text-sm font-bold ${Number(minutes) === preset ? "bg-sky-500 border-sky-500 text-white" : "border-[var(--card-border)] hover:border-sky-500"}`}
              >
                {preset} min
              </button>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <span className="opacity-75">{t("break_custom_minutes")}</span>
              <input
                type="number"
                min="1"
                max={BREAK_MAX_MINUTES}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                onBlur={() => setMinutes(clampBreakMinutes(minutes))}
                className="w-20 bg-[var(--background)] border border-[var(--card-border)] rounded-xl px-3 py-2 font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold opacity-80 mb-1.5">{t("break_station")}</legend>
          {[{ id: NO_SOUND, name: t("break_no_sound"), descriptionKey: "break_no_sound_hint" }, ...BREAK_STATIONS].map((station) => (
            <label
              key={station.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-2.5 ${stationId === station.id ? "border-sky-500 bg-sky-500/10" : "border-[var(--card-border)] hover:border-sky-500/60"}`}
            >
              <input
                type="radio"
                name="break-station"
                value={station.id}
                checked={stationId === station.id}
                onChange={() => setStationId(station.id)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-bold">{station.id === NO_SOUND ? "🔇 " : "🎵 "}{station.name}</span>
                <span className="block text-xs opacity-70">{t(station.descriptionKey)}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <button type="submit" className="w-full rounded-xl bg-sky-500 px-5 py-3 font-black text-white hover:bg-sky-400">
          ☕ {t("break_start", { minutes: clampBreakMinutes(minutes) })}
        </button>
      </form>
    </div>
  );
}
