"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const HEARTBEAT_MS = 15000;
const EXPIRY_MS = 45000;
const EVENT = "player-heartbeat";

export function useRoomPresence(sessionId, playerId) {
  const [presence, setPresence] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    let subscribed = false;
    const seen = new Map();
    const channel = supabase.channel(`room-presence-${sessionId}`);

    const publish = () => {
      if (!active || !subscribed || !playerId) return;
      void channel.send({ type: "broadcast", event: EVENT, payload: { playerId } });
    };

    const refresh = () => {
      if (!active) return;
      const cutoff = Date.now() - EXPIRY_MS;
      let changed = false;
      for (const [id, lastSeen] of seen) {
        if (lastSeen <= cutoff) {
          seen.delete(id);
          changed = true;
        }
      }
      if (changed) setPresence({ sessionId, ids: new Set(seen.keys()) });
    };

    if (!playerId) {
      channel.on("broadcast", { event: EVENT }, ({ payload }) => {
        if (!active || typeof payload?.playerId !== "string") return;
        const id = payload.playerId;
        const isNew = !seen.has(id);
        seen.set(id, Date.now());
        if (isNew) setPresence({ sessionId, ids: new Set(seen.keys()) });
      });
    }

    channel.subscribe((status) => {
      subscribed = status === "SUBSCRIBED";
      publish();
    });

    const timer = setInterval(playerId ? publish : refresh, playerId ? HEARTBEAT_MS : 1000);
    if (playerId) {
      window.addEventListener("focus", publish);
      document.addEventListener("visibilitychange", publish);
    }

    return () => {
      active = false;
      clearInterval(timer);
      if (playerId) {
        window.removeEventListener("focus", publish);
        document.removeEventListener("visibilitychange", publish);
      }
      void supabase.removeChannel(channel);
    };
  }, [sessionId, playerId]);

  return presence && sessionId && presence.sessionId === sessionId ? presence.ids : null;
}
