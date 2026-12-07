// Nome da escola do plano Institucional: espaços colapsados e aparados, entre 2 e 120 caracteres.
// Sem nome válido, usa "Escola de <nome ou e-mail do gestor>".
export function normalizeSchoolName(typed, fallbackOwner) {
  const name = typeof typed === "string" ? typed.replace(/\s+/g, " ").trim() : "";
  if (name.length >= 2 && name.length <= 120) return name;
  const owner = typeof fallbackOwner === "string" ? fallbackOwner.replace(/\s+/g, " ").trim() : "";
  return ("Escola de " + (owner || "gestor")).slice(0, 120).trim();
}
