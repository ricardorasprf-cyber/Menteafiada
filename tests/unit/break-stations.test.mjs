import assert from "node:assert/strict";
import test from "node:test";
import { BREAK_STATIONS, clampBreakMinutes, findBreakStation, formatBreakClock } from "../../src/lib/breakStations.js";

test("rádios só em https e com tipo conhecido", () => {
  for (const station of BREAK_STATIONS) {
    assert.match(station.url, /^https:\/\//, station.id);
    assert.ok(["hls", "direct"].includes(station.type), station.id);
  }
  assert.equal(new Set(BREAK_STATIONS.map((s) => s.id)).size, BREAK_STATIONS.length);
});

test("minutos entre 1 e 60", () => {
  assert.equal(clampBreakMinutes(15), 15);
  assert.equal(clampBreakMinutes("7"), 7);
  assert.equal(clampBreakMinutes(0), 1);
  assert.equal(clampBreakMinutes(999), 60);
  assert.equal(clampBreakMinutes("abc"), 10);
});

test("relógio do intervalo", () => {
  assert.equal(formatBreakClock(10 * 60_000), "10:00");
  assert.equal(formatBreakClock(61_500), "01:02");
  assert.equal(formatBreakClock(-5), "00:00");
});

test("busca rádio pelo id", () => {
  assert.equal(findBreakStation("mec-fm")?.name, "Rádio MEC FM");
  assert.equal(findBreakStation("nenhuma"), null);
});

test("volume da rádio entre 0 e 100%", async () => {
  const { clampBreakVolume, stepBreakVolume, breakVolumeIcon, BREAK_VOLUME_STEP } = await import("../../src/lib/breakStations.js");
  assert.equal(clampBreakVolume(0.5), 0.5);
  assert.equal(clampBreakVolume(1.7), 1);
  assert.equal(clampBreakVolume(-1), 0);
  assert.equal(clampBreakVolume("x"), 0.8);
  assert.equal(clampBreakVolume(0.33), 0.35);
  assert.equal(stepBreakVolume(0.8, BREAK_VOLUME_STEP), 0.9);
  assert.equal(stepBreakVolume(0.95, BREAK_VOLUME_STEP), 1);
  assert.equal(stepBreakVolume(0.05, -BREAK_VOLUME_STEP), 0);
  assert.equal(stepBreakVolume(0.7, -BREAK_VOLUME_STEP), 0.6);
  assert.equal(breakVolumeIcon(0.8), "🔊");
  assert.equal(breakVolumeIcon(0.5), "🔉");
  assert.equal(breakVolumeIcon(0.2), "🔈");
  assert.equal(breakVolumeIcon(0), "🔇");
  assert.equal(breakVolumeIcon(0.8, true), "🔇");
});

test("links do YouTube viram o código do vídeo", async () => {
  const { parseYouTubeId, youTubeEmbedUrl } = await import("../../src/lib/breakStations.js");
  const id = "dQw4w9WgXcQ";
  for (const link of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/watch?v=${id}&t=42s&list=PL123`,
    `https://youtu.be/${id}?si=abc`,
    `youtu.be/${id}`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}?feature=share`,
    `https://www.youtube.com/embed/${id}`,
    `https://music.youtube.com/watch?v=${id}`,
    id,
  ]) assert.equal(parseYouTubeId(link), id, link);
  for (const bad of ["", "   ", "https://vimeo.com/123", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=curto", "javascript:alert(1)", "https://www.youtube.com/channel/UC123"]) {
    assert.equal(parseYouTubeId(bad), null, bad);
  }
  const url = new URL(youTubeEmbedUrl(id, "https://menteafiada.net"));
  assert.equal(url.origin, "https://www.youtube-nocookie.com");
  assert.equal(url.pathname, `/embed/${id}`);
  assert.equal(url.searchParams.get("enablejsapi"), "1");
  assert.equal(url.searchParams.get("origin"), "https://menteafiada.net");
});

test("toda rádio tem domínio liberado na política de segurança", async () => {
  const fs = await import("node:fs");
  const vercel = JSON.parse(fs.readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
  const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy").value;
  const directive = (name) => (csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) || "").split(/\s+/).slice(1);
  const media = directive("media-src");
  const allowed = (host, list) => list.some((src) => {
    const h = src.replace(/^https:\/\//, "");
    return h === host || (h.startsWith("*.") && host.endsWith(h.slice(1)));
  });
  for (const station of BREAK_STATIONS) {
    const host = new URL(station.url).hostname;
    assert.ok(allowed(host, media), `media-src sem ${host}`);
    if (station.type === "hls") assert.ok(allowed(host, directive("connect-src")), `connect-src sem ${host}`);
  }
  for (const redirect of ["ilm.stream18.radiohost.de", "livestreaming-node-3.srg-ssr.ch"]) assert.ok(allowed(redirect, media), redirect);
  assert.ok(media.includes("blob:"), "media-src sem blob: (hls.js)");
  assert.ok(directive("frame-src").includes("https://www.youtube-nocookie.com"), "frame-src sem youtube-nocookie");
});
