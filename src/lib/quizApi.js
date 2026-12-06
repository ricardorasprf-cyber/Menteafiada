// Chamada às gravações de quizzes pelo servidor. Lança Error com .code e os detalhes devolvidos.
export async function quizApi(action, payload = {}) {
  const response = await fetch("/api/quizzes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
