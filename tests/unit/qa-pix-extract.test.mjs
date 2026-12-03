import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/app/api/qa/payments/route.js", import.meta.url), "utf8");

test("o extrato de QA exige papel administrativo verificado no Clerk", async () => {
  let userId = null;
  let role = "participant";
  let profileId = "synthetic";
  let reads = 0;
  const context = createContext({ URL, Response });
  const route = new SourceTextModule(source, { context });
  const dependencies = {
    "@clerk/nextjs/server": {
      auth: async () => ({ userId }),
      currentUser: async () => ({ id: profileId, publicMetadata: { role } }),
    },
    "@/lib/qaPix": {
      isQaPixEnabled: () => true,
      getQaPixAccess: async () => null,
      getQaPixDatabase: () => ({
        from(table) {
          assert.equal(table, "payment_transactions");
          return {
            select() { return this; },
            order() { return this; },
            async limit() {
              reads++;
              return { data: [{ id: "synthetic-payment" }] };
            },
          };
        },
      }),
    },
  };
  await route.link((specifier) => {
    const exports = Object.entries(dependencies[specifier]);
    return new SyntheticModule(exports.map(([name]) => name), function () {
      for (const [name, value] of exports) this.setExport(name, value);
    }, { context });
  });
  await route.evaluate();
  const request = { url: "https://qa.example.test/api/qa/payments?view=owner" };
  const get = route.namespace.GET;
  assert.equal((await get(request)).status, 401);
  userId = "synthetic";
  assert.equal((await get(request)).status, 403);
  role = "owner";
  profileId = "another-user";
  assert.equal((await get(request)).status, 403);
  assert.equal(reads, 0);
  profileId = userId;
  const result = await get(request);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { transactions: [{ id: "synthetic-payment" }] });
  assert.equal(reads, 1);
});
