// Rádios do Intervalo: lista escolhida pelo usuário, conferida no navegador em 07/12/2026 (todas tocaram).
// Ficaram de fora as que não tocaram daqui: SomaFM (Drone Zone, Groove Salad) e ABC Jazz.
// Cada domínio precisa estar liberado em "media-src" na política de segurança (vercel.json), inclusive
// os servidores para onde a rádio redireciona (*.radiohost.de, *.srg-ssr.ch); sem isso o navegador bloqueia o som.
// "hls": playlist .m3u8 (tocada com hls.js onde o navegador não toca HLS sozinho); "direct": áudio contínuo.
export const BREAK_STATIONS = [
  {
    id: "hits",
    name: "Coldplay & Hits",
    descriptionKey: "break_station_hits",
    url: "https://streams.ilovemusic.de/iloveradio109.mp3",
    type: "direct",
  },
  {
    id: "swiss-jazz",
    name: "Radio Swiss Jazz",
    descriptionKey: "break_station_swiss_jazz",
    url: "https://stream.srg-ssr.ch/srgssr/rsj/mp3/128",
    type: "direct",
  },
  {
    id: "bossa-nova",
    name: "Bossa Nova",
    descriptionKey: "break_station_bossa_nova",
    url: "https://strm112.1.fm/bossanova_mobile_mp3",
    type: "direct",
  },
  {
    id: "lofi",
    name: "Lofi HipHop Radio",
    descriptionKey: "break_station_lofi",
    url: "https://streams.ilovemusic.de/iloveradio17.mp3",
    type: "direct",
  },
  {
    id: "classic-fm",
    name: "Classic FM",
    descriptionKey: "break_station_classic_fm",
    url: "https://media-ssl.musicradio.com/ClassicFM",
    type: "direct",
  },
  {
    id: "smooth-jazz",
    name: "SmoothJazz.com",
    descriptionKey: "break_station_smooth_jazz",
    url: "https://smoothjazz.cdnstream1.com/2585_128.mp3",
    type: "direct",
  },
  {
    id: "chill-lounge",
    name: "I Love Chill & Lounge",
    descriptionKey: "break_station_chill_lounge",
    url: "https://streams.ilovemusic.de/iloveradio16.mp3",
    type: "direct",
  },
  {
    id: "chillout-lounge",
    name: "Chillout Lounge",
    descriptionKey: "break_station_chillout_lounge",
    url: "https://strm112.1.fm/chilloutlounge_mobile_mp3",
    type: "direct",
  },
  {
    id: "mec-fm",
    name: "Rádio MEC FM",
    descriptionKey: "break_station_mec",
    url: "https://radiomecfm-stream.ebc.com.br/ebc/radiomecfm/playlist.m3u8",
    type: "hls",
  },
];

export const BREAK_MINUTE_PRESETS = [5, 10, 15, 20];
export const BREAK_MAX_MINUTES = 60;

export function findBreakStation(id) {
  return BREAK_STATIONS.find((station) => station.id === id) ?? null;
}

// Minutos válidos: inteiro de 1 a 60.
export function clampBreakMinutes(value) {
  const minutes = Math.round(Number(value));
  if (!Number.isFinite(minutes)) return BREAK_MINUTE_PRESETS[1];
  return Math.min(BREAK_MAX_MINUTES, Math.max(1, minutes));
}

// mm:ss (ou h:mm:ss) a partir de milissegundos restantes.
export function formatBreakClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${String(minutes).padStart(2, "0")}:${seconds}`;
}

// Volume da rádio: de 0 a 1, em passos de 5%.
export const BREAK_VOLUME_STEP = 0.1;
export const BREAK_DEFAULT_VOLUME = 0.8;

export function clampBreakVolume(value) {
  const volume = Number(value);
  if (!Number.isFinite(volume)) return BREAK_DEFAULT_VOLUME;
  return Math.round(Math.min(1, Math.max(0, volume)) * 20) / 20;
}

export function stepBreakVolume(volume, delta) {
  return clampBreakVolume(clampBreakVolume(volume) + delta);
}

// Ícone conforme o nível (ou mudo).
export function breakVolumeIcon(volume, muted = false) {
  if (muted || volume <= 0) return "🔇";
  if (volume < 0.35) return "🔈";
  if (volume < 0.7) return "🔉";
  return "🔊";
}

// Vídeo do YouTube no intervalo: aceita links watch, youtu.be, shorts, live, embed e o código de 11 caracteres.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"];

export function parseYouTubeId(input) {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text) return null;
  if (YOUTUBE_ID.test(text)) return text;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!YOUTUBE_HOSTS.includes(url.hostname.toLowerCase())) return null;
  let candidate = null;
  if (url.hostname.toLowerCase() === "youtu.be") candidate = url.pathname.split("/")[1];
  else if (url.searchParams.get("v")) candidate = url.searchParams.get("v");
  else {
    const [, kind, id] = url.pathname.split("/");
    if (["shorts", "live", "embed", "v"].includes(kind)) candidate = id;
  }
  return candidate && YOUTUBE_ID.test(candidate) ? candidate : null;
}

// Endereço do player embutido (domínio sem cookies; a API por mensagens permite volume e mudo).
export function youTubeEmbedUrl(videoId, origin) {
  const params = new URLSearchParams({ autoplay: "1", enablejsapi: "1", playsinline: "1", rel: "0", loop: "1", playlist: videoId });
  if (origin) params.set("origin", origin);
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
}
