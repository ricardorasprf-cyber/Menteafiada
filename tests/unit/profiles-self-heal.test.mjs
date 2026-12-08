import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { insertMissingProfiles, profileFromClerkUser } from "../../src/lib/profileServer.js";
import { ownerCopy } from "../../src/locales/ownerCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const clerkUser = (extra = {}) => ({
  id: "user_sintetico_1",
  firstName: "Ana",
  lastName: "Teste",
  primaryEmailAddressId: "idn_2",
  emailAddresses: [
    { id: "idn_1", emailAddress: "antigo@exemplo.test" },
    { id: "idn_2", emailAddress: "ana@exemplo.test" },
  ],
  publicMetadata: {},
  ...extra,
});

test("perfil a partir do Clerk: e-mail principal, nome e plano gratuito", () => {
  assert.deepEqual(profileFromClerkUser(clerkUser()), {
    clerk_id: "user_sintetico_1", email: "ana@exemplo.test", name: "Ana Teste", role: "participant",
  });
});

test("perfil a partir do Clerk: papel só dos metadados e só se for válido", () => {
  assert.equal(profileFromClerkUser(clerkUser({ publicMetadata: { role: "creator_pro" } })).role, "creator_pro");
  assert.equal(profileFromClerkUser(clerkUser({ publicMetadata: { role: "superadmin" } })).role, "participant");
  assert.equal(profileFromClerkUser(clerkUser({ unsafeMetadata: { role: "owner" } })).role, "participant");
});

test("perfil a partir do Clerk: conta sem nome nem e-mail ainda gera linha válida", () => {
  const row = profileFromClerkUser({ id: "user_x", emailAddresses: [], username: "" });
  assert.deepEqual(row, { clerk_id: "user_x", email: "user_x@teste.local", name: "Novo Utilizador", role: "participant" });
});

test("criação ignora perfis existentes (nunca sobrescreve)", async () => {
  const calls = [];
  const db = {
    from(table) {
      return {
        upsert(rows, options) {
          calls.push({ table, rows, options });
          return { select: async () => ({ data: [{ clerk_id: rows[0].clerk_id }], error: null }) };
        },
      };
    },
  };
  assert.deepEqual(await insertMissingProfiles(db, []), [], "lista vazia não chama o banco");
  assert.equal(calls.length, 0);
  const created = await insertMissingProfiles(db, [profileFromClerkUser(clerkUser())]);
  assert.deepEqual(created, ["user_sintetico_1"]);
  assert.equal(calls[0].table, "profiles");
  assert.deepEqual(calls[0].options, { onConflict: "clerk_id", ignoreDuplicates: true });
});

test("primeiro acesso cria o perfil que falta, com a conta da própria sessão", () => {
  const route = read("src/app/api/profile/route.js");
  assert.match(route, /if \(!data\) \{\s*const user = await currentUser\(\);\s*if \(user\?\.id === userId\) \{\s*await insertMissingProfiles\(db, \[profileFromClerkUser\(user\)\]\);/);
});

test("sincronização: só o proprietário, prévia sem gravar e criação sem alterar existentes", () => {
  const route = read("src/app/api/admin/profiles/sync/route.js");
  for (const method of ["GET", "POST"]) {
    assert.match(route, new RegExp(`export async function ${method}\\(\\) \\{\\s*if \\(!await isOwner\\(\\)\\) return new Response\\(null, \\{ status: 403 \\}\\);`), method);
  }
  const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  assert.doesNotMatch(get, /insertMissingProfiles|upsert|insert\(|update\(|delete\(/, "a prévia não grava");
  assert.doesNotMatch(route, /\.update\(|\.delete\(/, "nunca altera nem apaga perfis");
});

test("painel do dono: botão de sincronizar pede confirmação antes de criar", () => {
  const page = read("src/app/dashboard/owner/page.js");
  assert.match(page, /onClick=\{previewClerkSync\}/);
  assert.match(page, /onClick=\{runClerkSync\}/);
  assert.match(page, /fetch\("\/api\/admin\/profiles\/sync", \{ method: "POST" \}\)/);
  for (const key of ["owner_sync_button", "owner_sync_checking", "owner_sync_none", "owner_sync_found", "owner_sync_confirm", "owner_sync_cancel", "owner_sync_done", "owner_sync_failed", "owner_sync_error"]) {
    assert.equal(ownerCopy[key]?.length, 4, key);
  }
});
