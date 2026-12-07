// Cálculos da central do jogador (/dashboard), sem acesso a banco, para poderem ser testados.
import { ARENA_HOURS } from "./arenaEngine.js";

const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000;

// Próxima batalha oficial da Arena (14h, 16h, 18h e 20h de Brasília) a partir de agora.
// Uma rodada que começou há menos de 1 minuto ainda conta como "agora".
export function nextArenaBattle(now = new Date()) {
  const br = new Date(now.getTime() - BRASILIA_OFFSET_MS);
  for (let day = 0; day < 2; day += 1) {
    for (const hour of ARENA_HOURS) {
      const slot = Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate() + day, hour) + BRASILIA_OFFSET_MS;
      if (slot + 60_000 > now.getTime()) return new Date(slot);
    }
  }
  return null;
}

// Posição no ranking: quantos têm mais pontos + 1. Sem pontos na temporada, sem posição.
export function rankingPosition(score, higherCount) {
  return score > 0 && Number.isInteger(higherCount) ? higherCount + 1 : null;
}
