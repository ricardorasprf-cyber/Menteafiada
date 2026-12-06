// Chamada à rota de progresso nos cursos.
export async function saveCourseProgress(action, payload) {
  let response;
  try {
    response = await fetch("/api/courses/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
  } catch {
    return { ok: false, data: {} };
  }
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}
