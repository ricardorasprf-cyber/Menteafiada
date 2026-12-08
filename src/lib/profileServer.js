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

// Linha de `profiles` a partir de uma conta do Clerk (objeto do SDK de servidor).
// Mesmos campos que o webhook `user.created` grava. O papel vem dos metadados
// públicos, que só o servidor altera; sem papel válido, a conta começa no plano
// gratuito (Explorador).
export function profileFromClerkUser(user) {
  const emails = user?.emailAddresses ?? [];
  const primary = emails.find((item) => item.id === user?.primaryEmailAddressId) ?? emails[0];
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
  const role = user?.publicMetadata?.role;
  return {
    clerk_id: user.id,
    email: primary?.emailAddress || `${user.id}@teste.local`,
    name: name || user?.username || "Novo Utilizador",
    role: ASSIGNABLE_ROLES.includes(role) ? role : "participant",
  };
}

// Cria os perfis que faltam e nunca altera os existentes. Devolve os clerk_id criados.
export async function insertMissingProfiles(db, rows) {
  if (!rows.length) return [];
  const { data, error } = await db.from("profiles")
    .upsert(rows, { onConflict: "clerk_id", ignoreDuplicates: true })
    .select("clerk_id");
  if (error) throw error;
  return (data ?? []).map((row) => row.clerk_id);
}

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
