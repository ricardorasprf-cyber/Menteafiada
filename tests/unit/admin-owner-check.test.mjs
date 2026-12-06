import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const [requesterSource, routeSource] = await Promise.all([
  read("src/lib/requester.js"),
  read("src/app/api/admin/update-role/route.js"),
]);

class FakeResponse {
  constructor(body, status) { this.body = body; this.status = status; }
  static json(body, init) { return new FakeResponse(body, init?.status ?? 200); }
}

// Carrega a rota com o Clerk simulado: `user` é a conta da sessão e
// `sessionClaims` simula um token sem publicMetadata (configuração padrão).
async function load(user) {
  const updates = [];
  const context = createContext({ console: { error() {} } });
  const clerk = new SyntheticModule(["auth", "currentUser", "clerkClient"], function () {
    this.setExport("auth", async () => ({ userId: user?.id ?? null, sessionClaims: {} }));
    this.setExport("currentUser", async () => user);
    this.setExport("clerkClient", async () => ({
      users: { updateUserMetadata: async (id, data) => { updates.push([id, data]); } },
    }));
  }, { context });
  const next = new SyntheticModule(["NextResponse"], function () {
    this.setExport("NextResponse", FakeResponse);
  }, { context });
  const requester = new SourceTextModule(requesterSource, { context });
  await requester.link(() => clerk);
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => specifier === "@/lib/requester" ? requester
    : specifier === "next/server" ? next : clerk);
  await route.evaluate();
  return { route: route.namespace, updates };
}

const request = (body) => ({ json: async () => body });

test("o proprietário sincroniza o papel no Clerk mesmo sem metadados no token", async () => {
  const { route, updates } = await load({ id: "user_owner", publicMetadata: { role: "owner" } });
  const response = await route.POST(request({ targetClerkId: "user_b", newRole: "student_pro", planTier: "student_pro" }));
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(updates)),
    [["user_b", { publicMetadata: { role: "student_pro", plan_tier: "student_pro" } }]]);
});

test("quem não é proprietário ou não tem sessão recebe 403 sem alterar o Clerk", async () => {
  for (const user of [null, { id: "user_m", publicMetadata: { role: "manager" } }, { id: "user_x", publicMetadata: {} }]) {
    const { route, updates } = await load(user);
    const response = await route.POST(request({ targetClerkId: "user_b", newRole: "owner" }));
    assert.equal(response.status, 403);
    assert.equal(updates.length, 0);
  }
});
