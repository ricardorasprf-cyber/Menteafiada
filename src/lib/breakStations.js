// Rádios do Intervalo: só emissoras com transmissão pública em https, conferidas em 07/12/2026.
// "hls": playlist .m3u8 (tocada com hls.js onde o navegador não toca HLS sozinho); "direct": áudio contínuo.
// As rádios da EBC liberam o acesso de outros sites (Access-Control-Allow-Origin: *).
export const BREAK_STATIONS = [
  {
    id: "mec-fm",
    name: "Rádio MEC FM",
    descriptionKey: "break_station_mec",
    url: "https://radiomecfm-stream.ebc.com.br/ebc/radiomecfm/playlist.m3u8",
    type: "hls",
  },
  {
    id: "nacional-fm",
    name: "Rádio Nacional FM",
    descriptionKey: "break_station_nacional",
    url: "https://radionacionalfm-stream.ebc.com.br/ebc/radionacionalfm/playlist.m3u8",
    type: "hls",
  },
  {
    id: "paradise-mellow",
    name: "Radio Paradise · Mellow",
    descriptionKey: "break_station_mellow",
    url: "https://stream.radioparadise.com/mellow-128",
    type: "direct",
  },
  {
    id: "paradise-main",
    name: "Radio Paradise",
    descriptionKey: "break_station_paradise",
    url: "https://stream.radioparadise.com/mp3-128",
    type: "direct",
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
