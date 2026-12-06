import { createClient } from "@supabase/supabase-js";

// Perfis só são lidos e gravados no servidor, com a chave de serviço.
// O navegador não acessa mais a tabela `profiles` diretamente.
export function getProfilesDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Banco de perfis indisponível.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const ASSIGNABLE_ROLES = ["participant", "student_pro", "creator", "creator_pro", "manager", "owner"];

const PREFERENCE_FLAGS = ["music", "sfx", "memes", "read_aloud"];
const THEMES = ["classic", "sepia", "dark", "synthwave"];

// Mantém apenas chaves conhecidas com valores válidos e descarta o resto, para
// que preferências antigas gravadas no perfil não impeçam o salvamento.
// Retorna null quando a entrada não é um objeto.
export function sanitizePreferences(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const result = {};
  for (const key of PREFERENCE_FLAGS) {
    if (typeof input[key] === "boolean") result[key] = input[key];
  }
  if (THEMES.includes(input.theme)) result.theme = input.theme;
  return result;
}

// Data no formato AAAA-MM-DD, existente e entre 1900 e hoje.
export function isValidBirthdate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  return date.getUTCFullYear() >= 1900 && date <= new Date();
}
