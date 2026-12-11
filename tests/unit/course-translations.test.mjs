import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/app/api/courses/studio/route.js", import.meta.url), "utf8");
const courseId = "11111111-2222-4333-8444-555555555555";
const url = "https://courses.example.test/api/courses/studio";

test("somente o autor edita traduções e publicar preserva a separação do rascunho", async () => {
  const writes = [];
  let user = null;
  const db = {
    from(table) {
      if (table === "courses") return {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: { creator_clerk_id: "author" } }),
      };
      assert.equal(table, "course_translations");
      return {
        async upsert(rows) {
          writes.push(Array.from(rows, (row) => row.published));
          return { error: null };
        },
      };
    },
  };
  const dependencies = {
    "@clerk/nextjs/server": { currentUser: async () => user },
    "@supabase/supabase-js": { createClient: () => db },
    "@/lib/planLimits": { resolveUserPlan: () => null },
    "@/lib/pixCheckout": { getPixAccess: async () => null, getPixEntitlement: async () => null, getInstitutionalEducatorAccess: async () => null },
    "@/lib/trials": { getTrialAccess: async () => null },
  };
  const context = createContext({ process: { env: {} }, URL, Response });
  const route = new SourceTextModule(source, { context });
  await route.link((specifier) => {
    const exports = Object.entries(dependencies[specifier]);
    return new SyntheticModule(exports.map(([name]) => name), function () {
      for (const [name, value] of exports) this.setExport(name, value);
    }, { context });
  });
  await route.evaluate();
  const request = (publish) => new Request(url, {
    method: "POST",
    body: JSON.stringify({ action: "translation", courseId, input: { locale: "fr", title: "Cours", body: "Description", publish } }),
  });
  const post = route.namespace.POST;
  assert.equal((await post(request(true))).status, 401);
  user = { id: "other", publicMetadata: { role: "owner" } };
  assert.equal((await post(request(true))).status, 404);
  assert.deepEqual(writes, []);
  user = { id: "author" };
  assert.equal((await post(request(false))).status, 200);
  assert.equal((await post(request(true))).status, 200);
  assert.deepEqual(writes, [[false], [false, true]]);
});
