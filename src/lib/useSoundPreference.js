"use client";

import { useSyncExternalStore } from "react";
import { sounds } from "@/lib/soundEffects";

const preferenceEvent = "menteafiada:sound-preference";

function subscribe(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(preferenceEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(preferenceEvent, callback);
  };
}

function readPreference() {
  try {
    return window.localStorage.getItem("sfx_enabled") !== "false";
  } catch {
    return sounds.enabled;
  }
}

function writePreference(enabled) {
  sounds.setEnabled(enabled);
  window.dispatchEvent(new Event(preferenceEvent));
}

export function useSoundPreference() {
  return [useSyncExternalStore(subscribe, readPreference, () => true), writePreference];
}
