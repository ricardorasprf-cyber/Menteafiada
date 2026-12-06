// Chamada às gravações das partidas ao vivo pelo servidor. Lança Error com .code e o status.
export async function liveApi(action, payload = {}, playerToken = null) {
  const headers = { "Content-Type": "application/json" };
  if (playerToken) headers["x-live-player-token"] = playerToken;
  const response = await fetch("/api/game/live", {
    method: "POST",
    headers,
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "server_error");
    Object.assign(error, data, { code: data.error || "server_error", status: response.status });
    throw error;
  }
  return data;
}

// Atualiza a sala do apresentador; em caso de falha registra e devolve null.
export async function updateLiveSession(sessionId, patch) {
  try {
    const { session } = await liveApi("update_session", { sessionId, patch });
    return session;
  } catch (error) {
    console.warn("[MenteAfiada] Falha ao atualizar a sala:", error.code);
    return null;
  }
}
