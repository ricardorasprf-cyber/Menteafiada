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
