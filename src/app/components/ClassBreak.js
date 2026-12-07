/**
 * Intervalo da turma: o professor escolhe os minutos e o som (uma rádio, um vídeo do YouTube ou sem som);
 * a tela do professor mostra a contagem regressiva e toca o som, e os alunos
 * veem "Intervalo — voltamos em mm:ss". O som pode ser trocado no meio do intervalo e para sozinho no fim.
 * Comunicação em tempo real pelo canal da sala, como a nuvem e o termômetro.
 * O professor reenvia o tempo restante a cada 10 s: quem entra ou reconecta no meio vê o intervalo.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/lib/supabase";
import {
  BREAK_DEFAULT_VOLUME,
  BREAK_MAX_MINUTES,
  BREAK_MINUTE_PRESETS,
  BREAK_STATIONS,
  BREAK_VOLUME_STEP,
  breakVolumeIcon,
  clampBreakMinutes,
  clampBreakVolume,
  findBreakStation,
  formatBreakClock,
  parseYouTubeId,
  stepBreakVolume,
  youTubeEmbedUrl,
} from "@/lib/breakStations";

const SYNC_INTERVAL_MS = 10_000;
const NO_SOUND = "none";
const YOUTUBE = "youtube";
const YOUTUBE_ORIGIN = "https://www.youtube-nocookie.com";
const VOLUME_STORAGE_KEY = "menteafiada:break-volume";
const SILENT = { kind: "none" };

// Dados do intervalo enviados aos alunos (tempo restante, nome do som e tipo).
function syncPayload(current) {
  return { remainingMs: current.endsAt - Date.now(), stationName: current.stationName, soundKind: current.soundKind };
}

function readSavedVolume() {
  try {
    const saved = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    return saved === null ? BREAK_DEFAULT_VOLUME : clampBreakVolume(saved);
  } catch {
    return BREAK_DEFAULT_VOLUME;
  }
}

// Controle do volume: silenciar, −, faixa com porcentagem e +.
function RadioVolume({ t, volume, muted, onVolume, onToggleMute, dark = false }) {
  const percent = Math.round(volume * 100);
  const button = dark
    ? "border-white/25 hover:bg-white/10"
    : "border-[var(--card-border)] hover:border-sky-500";
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-2" role="group" aria-label={t("break_volume")}>
      <button
        type="button"
        onClick={onToggleMute}
        aria-pressed={muted}
        title={muted ? t("break_unmute") : t("break_mute")}
        className={`min-w-[2.75rem] rounded-xl border px-3 py-2 text-lg leading-none ${button}`}
      >
        <span aria-hidden="true">{breakVolumeIcon(volume, muted)}</span>
        <span className="sr-only">{muted ? t("break_unmute") : t("break_mute")}</span>
      </button>
      <button
        type="button"
        onClick={() => onVolume(stepBreakVolume(volume, -BREAK_VOLUME_STEP))}
        disabled={volume <= 0}
        aria-label={t("break_volume_down")}
        title={t("break_volume_down")}
        className={`h-10 w-10 rounded-xl border text-xl font-black leading-none disabled:opacity-40 ${button}`}
      >
        −
      </button>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        onChange={(event) => onVolume(clampBreakVolume(event.target.value))}
        aria-label={t("break_volume")}
        aria-valuetext={`${percent}%`}
        className={`h-2 w-40 cursor-pointer sm:w-56 ${dark ? "accent-emerald-400" : "accent-sky-500"}`}
      />
      <button
        type="button"
        onClick={() => onVolume(stepBreakVolume(volume, BREAK_VOLUME_STEP))}
        disabled={volume >= 1}
        aria-label={t("break_volume_up")}
        title={t("break_volume_up")}
        className={`h-10 w-10 rounded-xl border text-xl font-black leading-none disabled:opacity-40 ${button}`}
      >
        +
      </button>
      <span className={`w-12 text-right text-sm font-bold tabular-nums ${muted ? "line-through opacity-50" : ""}`} aria-hidden="true">
        {percent}%
      </span>
    </div>
  );
}

// Escolha do som: sem som, uma das rádios ou um vídeo do YouTube (com o campo do link).
function SoundPicker({ t, name, choice, onChoice, youtubeInput, onYoutubeInput, youtubeInvalid, dark = false }) {
  const options = [
    { id: NO_SOUND, icon: "🔇", label: t("break_no_sound"), description: t("break_no_sound_hint") },
    ...BREAK_STATIONS.map((station) => ({ id: station.id, icon: "🎵", label: station.name, description: t(station.descriptionKey) })),
    { id: YOUTUBE, icon: "🎬", label: t("break_youtube"), description: t("break_youtube_hint") },
  ];
  const tone = dark
    ? { on: "border-emerald-400 bg-emerald-400/15", off: "border-white/15 hover:border-white/40", muted: "text-white/60" }
    : { on: "border-sky-500 bg-sky-500/10", off: "border-[var(--card-border)] hover:border-sky-500/60", muted: "opacity-70" };
  return (
    <div className="space-y-3 text-left">
      <div className="grid max-h-[38vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.id}
            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 ${choice === option.id ? tone.on : tone.off}`}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={choice === option.id}
              onChange={() => onChoice(option.id)}
              className="mt-1"
            />
            <span className="min-w-0">
              <span className="block text-sm font-bold">{option.icon} {option.label}</span>
              <span className={`block text-xs ${tone.muted}`}>{option.description}</span>
            </span>
          </label>
        ))}
      </div>
      {choice === YOUTUBE && (
        <label className="block space-y-1">
          <span className="text-xs font-bold">{t("break_youtube_link")}</span>
          <input
            type="url"
            inputMode="url"
            autoComplete="off"
            value={youtubeInput}
            onChange={(event) => onYoutubeInput(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={youtubeInvalid}
            className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 ${dark ? "border-white/25 bg-white/10 text-white placeholder:text-white/40 focus:ring-emerald-400" : "border-[var(--card-border)] bg-[var(--background)] focus:ring-sky-500"}`}
          />
          {youtubeInvalid && (
            <span role="alert" className={`block text-xs font-semibold ${dark ? "text-amber-300" : "text-rose-500"}`}>
              {t("break_youtube_invalid")}
            </span>
          )}
        </label>
      )}
    </div>
  );
}

// Toca a rádio num elemento <audio>; playlists HLS usam hls.js quando o navegador não toca sozinho.
// isCurrent() diz se este som ainda vale (encerrar, trocar ou sair da tela no meio do carregamento descarta o resto);
// register() entrega o hls.js para ser destruído depois; onFatal() avisa quando a transmissão cai.
async function startRadio(audio, station, { isCurrent, register, onFatal }) {
  if (station.type === "hls" && !audio.canPlayType("application/vnd.apple.mpegurl")) {
    const { default: Hls } = await import("hls.js");
    if (!isCurrent()) return;
    if (!Hls.isSupported()) throw new Error("hls_unsupported");
    const hls = new Hls({ lowLatencyMode: false });
    register(hls);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data?.fatal) onFatal();
    });
    hls.loadSource(station.url);
    hls.attachMedia(audio);
    await audio.play();
    return;
  }
  audio.src = station.url;
  await audio.play();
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
  const [choice, setChoice] = useState(BREAK_STATIONS[0].id);
  const [youtubeInput, setYoutubeInput] = useState("");
  const [youtubeInvalid, setYoutubeInvalid] = useState(false);
  // Intervalo em curso: fim no relógio deste aparelho (o tempo chega como "restante", sem depender do relógio do outro).
  const [activeBreak, setActiveBreak] = useState(null);
  // Som tocando agora na tela do professor: { kind: "none" | "radio" | "youtube", stationId?, videoId? }.
  const [playing, setPlaying] = useState(SILENT);
  const [showSwitch, setShowSwitch] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(false);
  // Último volume usado neste navegador. O volume só aparece com o popup ou a contagem abertos, nunca na primeira renderização.
  const [volume, setVolume] = useState(() => (typeof window === "undefined" ? BREAK_DEFAULT_VOLUME : readSavedVolume()));
  const [radioError, setRadioError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [radioLoading, setRadioLoading] = useState(false);

  const channelRef = useRef(null);
  const audioRef = useRef(null);
  const hlsRef = useRef(null);
  const ytRef = useRef(null);
  const activeRef = useRef(null);
  // Elemento que está tocando (o ref do React já vem vazio na limpeza da desmontagem) e rodada do som.
  const playingAudioRef = useRef(null);
  const radioRunRef = useRef(0);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);

  const send = useCallback((event, payload = {}) => {
    channelRef.current?.send({ type: "broadcast", event, payload }).catch(() => {});
  }, []);

  const silence = useCallback(() => {
    radioRunRef.current += 1;
    stopRadio(playingAudioRef.current ?? audioRef.current, hlsRef.current);
    hlsRef.current = null;
    playingAudioRef.current = null;
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const channel = supabase.channel(`class-break-${sessionId}`, { config: { broadcast: { self: false } } });
    if (!isHost) {
      const apply = ({ payload }) => {
        const remaining = Number(payload?.remainingMs);
        if (!Number.isFinite(remaining) || remaining <= 0) return;
        setFinished(false);
        setActiveBreak({
          endsAt: Date.now() + remaining,
          stationName: typeof payload.stationName === "string" ? payload.stationName.slice(0, 80) : null,
          soundKind: payload.soundKind === YOUTUBE ? YOUTUBE : "radio",
        });
      };
      channel
        .on("broadcast", { event: "break_start" }, apply)
        .on("broadcast", { event: "break_sync" }, apply)
        .on("broadcast", { event: "break_end" }, () => setActiveBreak(null));
    }
    channel.subscribe();
    channelRef.current = channel;
    return () => {
      // Professor saindo da tela no meio do intervalo: avisa os alunos antes de fechar o canal.
      if (isHost && activeRef.current) {
        channel.send({ type: "broadcast", event: "break_end", payload: {} }).catch(() => {});
      }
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
          setPlaying(SILENT);
          setShowSwitch(false);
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
      if (current) send("break_sync", syncPayload(current));
    }, SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isHost, activeBreak, send]);

  // Volume e mudo valem para a rádio (<audio>) e para o vídeo (comandos ao player do YouTube).
  const postToPlayer = useCallback((func, args = []) => {
    ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args, id: 1, channel: "widget" }), YOUTUBE_ORIGIN);
  }, []);

  const syncPlayerVolume = useCallback(() => {
    postToPlayer("setVolume", [Math.round(volumeRef.current * 100)]);
    postToPlayer(mutedRef.current ? "mute" : "unMute");
  }, [postToPlayer]);

  useEffect(() => {
    volumeRef.current = volume;
    mutedRef.current = muted;
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
    if (playing.kind === YOUTUBE) syncPlayerVolume();
  }, [volume, muted, playing, syncPlayerVolume]);

  // Respostas do player: pronto (aplica o volume) ou erro (vídeo bloqueado para outros sites, removido etc.).
  useEffect(() => {
    if (playing.kind !== YOUTUBE) return;
    const onMessage = (event) => {
      if (event.origin !== YOUTUBE_ORIGIN || event.source !== ytRef.current?.contentWindow) return;
      let data;
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.event === "onReady") syncPlayerVolume();
      if (data?.event === "onError") setVideoError(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [playing.kind, syncPlayerVolume]);

  // Avisa o player que queremos os eventos dele e aplica o volume; repete por alguns segundos enquanto ele inicia.
  const onPlayerLoad = () => {
    const hello = () => ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YOUTUBE_ORIGIN);
    hello();
    [400, 1500, 3500].forEach((delay) => setTimeout(() => {
      hello();
      syncPlayerVolume();
    }, delay));
  };

  const changeVolume = useCallback((value) => {
    const next = clampBreakVolume(value);
    setVolume(next);
    if (next > 0) setMuted(false);
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(next));
    } catch {}
  }, []);

  const toggleMute = useCallback(() => setMuted((value) => !value), []);

  // Atalhos na contagem do professor: ↑/↓ ajustam o volume, M silencia.
  const hasSound = Boolean(isHost && activeBreak?.stationName);
  useEffect(() => {
    if (!hasSound) return;
    const onKey = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        const next = stepBreakVolume(volumeRef.current, event.key === "ArrowUp" ? BREAK_VOLUME_STEP : -BREAK_VOLUME_STEP);
        volumeRef.current = next;
        setVolume(next);
        try {
          window.localStorage.setItem(VOLUME_STORAGE_KEY, String(next));
        } catch {}
        if (event.key === "ArrowUp") setMuted(false);
      } else if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        setMuted((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasSound]);

  // Sair da tela do professor encerra o som (o aviso aos alunos sai na limpeza do canal).
  useEffect(() => () => silence(), [silence]);

  // Som escolhido no seletor; link do YouTube inválido devolve erro e nada começa.
  const resolveChoice = () => {
    if (choice === NO_SOUND) return { sound: SILENT, label: null };
    if (choice === YOUTUBE) {
      const videoId = parseYouTubeId(youtubeInput);
      return videoId ? { sound: { kind: YOUTUBE, videoId }, label: t("break_youtube") } : { error: true };
    }
    const station = findBreakStation(choice);
    return station ? { sound: { kind: "radio", station }, label: station.name } : { sound: SILENT, label: null };
  };

  const playSound = async (sound) => {
    silence();
    setRadioError(false);
    setVideoError(false);
    setRadioLoading(false);
    setPlaying(sound.kind === "radio" ? { kind: "radio", stationId: sound.station.id } : sound);
    if (sound.kind !== "radio" || !audioRef.current) return;
    const run = radioRunRef.current;
    const isCurrent = () => radioRunRef.current === run;
    const audio = audioRef.current;
    audio.volume = volumeRef.current;
    audio.muted = mutedRef.current;
    playingAudioRef.current = audio;
    const fail = () => {
      if (!isCurrent()) return;
      silence();
      setRadioError(true);
      setRadioLoading(false);
    };
    setRadioLoading(true);
    try {
      await startRadio(audio, sound.station, {
        isCurrent,
        register: (hls) => {
          hlsRef.current = hls;
        },
        onFatal: fail,
      });
      if (isCurrent()) setRadioLoading(false);
    } catch {
      fail();
    }
  };

  const startBreak = async (event) => {
    event.preventDefault();
    const resolved = resolveChoice();
    if (resolved.error) {
      setYoutubeInvalid(true);
      return;
    }
    const total = clampBreakMinutes(minutes) * 60_000;
    const next = { endsAt: Date.now() + total, stationName: resolved.label, soundKind: resolved.sound.kind };
    setFinished(false);
    setShowSwitch(false);
    activeRef.current = next;
    setActiveBreak(next);
    send("break_start", syncPayload(next));
    await playSound(resolved.sound);
  };

  // Troca o som sem mexer na contagem; os alunos recebem o novo nome.
  const applySwitch = async () => {
    const resolved = resolveChoice();
    if (resolved.error) {
      setYoutubeInvalid(true);
      return;
    }
    const current = activeRef.current;
    if (!current) return;
    const next = { ...current, stationName: resolved.label, soundKind: resolved.sound.kind };
    activeRef.current = next;
    setActiveBreak(next);
    setShowSwitch(false);
    send("break_sync", syncPayload(next));
    await playSound(resolved.sound);
  };

  const chooseSound = (id) => {
    setChoice(id);
    setYoutubeInvalid(false);
  };

  const typeYoutube = (value) => {
    setYoutubeInput(value);
    setYoutubeInvalid(false);
  };

  const addMinute = () => {
    const current = activeRef.current;
    if (!current) return;
    const next = { ...current, endsAt: Math.min(current.endsAt + 60_000, Date.now() + BREAK_MAX_MINUTES * 60_000) };
    activeRef.current = next;
    setActiveBreak(next);
    send("break_sync", syncPayload(next));
  };

  const endBreak = () => {
    silence();
    setPlaying(SILENT);
    setShowSwitch(false);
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
          {activeBreak.stationName && (
            <p className="text-xs opacity-60">{activeBreak.soundKind === YOUTUBE ? "🎬" : "🎵"} {activeBreak.stationName}</p>
          )}
        </div>
      </div>
    );
  }

  // Professor: contagem em tela cheia (projetor) com o som, o vídeo e os controles.
  if (activeBreak && remaining > 0) {
    const showVideo = playing.kind === YOUTUBE;
    const origin = typeof window === "undefined" ? undefined : window.location.origin;
    return (
      <>
        {audioElement}
        {/* pt-20: o cabeçalho do site fica por cima; o conteúdo começa abaixo dele. */}
        <div className="fixed inset-0 z-[998] overflow-y-auto bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 p-4 pt-20 text-white">
          <div className={`mx-auto flex min-h-full w-full flex-col items-center justify-center text-center ${showVideo ? "max-w-4xl space-y-4 py-1" : "max-w-2xl space-y-6 py-6"}`}>
            {!showVideo && <p className="text-6xl" aria-hidden="true">☕</p>}
            {/* Com vídeo, título e relógio dividem a linha e o vídeo cabe na altura da tela (projetor), sem rolar. */}
            <div className={showVideo ? "flex flex-wrap items-center justify-center gap-x-6 gap-y-1" : "space-y-6"}>
              <h2 className="text-3xl md:text-4xl font-black">{showVideo && <span aria-hidden="true">☕ </span>}{t("break_title")}</h2>
              <p
                className={`leading-none font-black tabular-nums tracking-tight ${showVideo ? "text-6xl md:text-7xl" : "text-[22vw] md:text-[10rem]"}`}
                aria-live="off"
                data-testid="break-clock"
              >
                {formatBreakClock(remaining)}
              </p>
            </div>
            {showVideo && (
              <div
                className="w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl aspect-video"
                style={{ maxWidth: "min(100%, calc((100vh - 26rem) * 16 / 9))" }}
              >
                <iframe
                  key={playing.videoId}
                  ref={ytRef}
                  title={t("break_youtube")}
                  src={youTubeEmbedUrl(playing.videoId, origin)}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  onLoad={onPlayerLoad}
                  className="h-full w-full"
                />
              </div>
            )}
            {!showVideo && <p className="text-sm text-white/70">{t("break_students_see")}</p>}
            {activeBreak.stationName && (
              <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-4">
                <p className="font-bold">
                  {showVideo ? "🎬" : "🎵"} {activeBreak.stationName}
                  {radioLoading && <span className="ml-2 text-xs font-normal text-white/70">{t("break_radio_loading")}</span>}
                </p>
                <RadioVolume t={t} volume={volume} muted={muted} onVolume={changeVolume} onToggleMute={toggleMute} dark />
                {!showVideo && <p className="text-[11px] text-white/50">{t("break_volume_hint")}</p>}
                {radioError && <p role="alert" className="w-full text-xs text-amber-300">{t("break_radio_error")}</p>}
                {videoError && <p role="alert" className="w-full text-xs text-amber-300">{t("break_video_error")}</p>}
              </div>
            )}
            {showSwitch && (
              <div className="w-full max-w-2xl space-y-3 rounded-2xl border border-white/15 bg-white/5 p-4" role="group" aria-label={t("break_change_sound")}>
                <p className="text-sm font-bold">{t("break_change_sound")}</p>
                <SoundPicker
                  t={t}
                  name="break-sound-switch"
                  choice={choice}
                  onChoice={chooseSound}
                  youtubeInput={youtubeInput}
                  onYoutubeInput={typeYoutube}
                  youtubeInvalid={youtubeInvalid}
                  dark
                />
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={applySwitch} className="rounded-xl bg-emerald-500 px-5 py-2 font-bold text-slate-950 hover:bg-emerald-400">
                    {t("break_apply_sound")}
                  </button>
                  <button type="button" onClick={() => setShowSwitch(false)} className="rounded-xl border border-white/25 px-5 py-2 font-bold hover:bg-white/10">
                    {t("break_cancel")}
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={addMinute} className="rounded-xl border border-white/25 px-5 py-3 font-bold hover:bg-white/10">
                ⏱️ {t("break_add_minute")}
              </button>
              {!showSwitch && (
                <button type="button" onClick={() => setShowSwitch(true)} className="rounded-xl border border-white/25 px-5 py-3 font-bold hover:bg-white/10">
                  🔄 {t("break_change_sound")}
                </button>
              )}
              <button type="button" onClick={endBreak} className="rounded-xl bg-rose-500 px-5 py-3 font-bold hover:bg-rose-400">
                {t("break_end")}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (finished) {
    return (
      <>
        {audioElement}
        <div className="fixed inset-0 z-[998] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-sm w-full p-8 text-center shadow-2xl space-y-4">
            <p className="text-5xl" aria-hidden="true">🔔</p>
            <h2 className="text-2xl font-black">{t("break_over")}</h2>
            <button type="button" onClick={closeFinished} className="rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white hover:bg-indigo-500">
              {t("break_back_to_class")}
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!isOpen) return <>{audioElement}</>;

  return (
    <>
      {audioElement}
      <div className="fixed inset-0 z-[998] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 pt-20" role="dialog" aria-modal="true" aria-labelledby="class-break-title">
        <form onSubmit={startBreak} className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--foreground)] rounded-3xl max-w-2xl w-full max-h-[calc(100vh-6rem)] overflow-y-auto p-6 md:p-8 shadow-2xl space-y-5">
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
            <SoundPicker
              t={t}
              name="break-sound"
              choice={choice}
              onChoice={chooseSound}
              youtubeInput={youtubeInput}
              onYoutubeInput={typeYoutube}
              youtubeInvalid={youtubeInvalid}
            />
          </fieldset>

          {choice !== NO_SOUND && (
            <div className="space-y-2">
              <p className="text-xs font-bold opacity-80">{t("break_volume")}</p>
              <RadioVolume t={t} volume={volume} muted={muted} onVolume={changeVolume} onToggleMute={toggleMute} />
            </div>
          )}

          <button type="submit" className="w-full rounded-xl bg-sky-500 px-5 py-3 font-black text-white hover:bg-sky-400">
            ☕ {t("break_start", { minutes: clampBreakMinutes(minutes) })}
          </button>
        </form>
      </div>
    </>
  );
}
