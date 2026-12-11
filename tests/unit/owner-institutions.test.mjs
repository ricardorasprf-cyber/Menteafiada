import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/app/dashboard/owner/instituicoes/data.js", import.meta.url), "utf8");

async function loadWith({ user, db, listUsers = async () => ({ data: [] }) }) {
  const context = createContext({});
  const dependencies = {
    "server-only": {},
    "@clerk/nextjs/server": {
      currentUser: async () => user,
      clerkClient: async () => ({ users: { getUserList: listUsers } }),
    },
    "@/lib/pixCheckout": { getPaymentsDatabase: db },
  };
  const server = new SourceTextModule(source, { context });
  await server.link((specifier) => {
    const values = Object.entries(dependencies[specifier]);
    return new SyntheticModule(values.map(([name]) => name), function () {
      for (const [name, value] of values) this.setExport(name, value);
    }, { context });
  });
  await server.evaluate();
  return server.namespace.loadOwnerInstitutions();
}

test("instituições exigem proprietário antes de consultar dados", async () => {
  for (const [user, state] of [
    [null, "signedOut"],
    ...["participant", "admin", "manager", "creator_pro"].map((role) => [{ publicMetadata: { role } }, "forbidden"]),
  ]) {
    let databaseCalls = 0;
    const result = await loadWith({ user, db: () => { databaseCalls++; } });
    assert.equal(result.state, state);
    assert.equal(databaseCalls, 0);
    assert.equal(result.institutions, undefined);
  }
});

test("consulta distingue vigência, convites e vagas ocupadas de cada instituição", async () => {
  const tables = {
    organizations: [
      { id: "123456789012345678", name: "Colégio Síntese", manager_id: "manager-1", educator_seat_limit: 8 },
      { id: 2, name: "Instituto Modelo", manager_id: "manager-2" },
      { id: "1234567890123456789", name: "Escola Exemplo", manager_id: null, educator_seat_limit: 7 },
    ],
    institutional_educator_seats: [
      { organization_id: "123456789012345678", seat_number: 1, educator_clerk_id: "educator-1", invitation_email: "convite@example.test" },
      { organization_id: "123456789012345678", seat_number: 2, invitation_email: "pendente@example.test" },
      { organization_id: 2, seat_number: 3, educator_clerk_id: "educator-2", invitation_email: "anterior@example.test" },
    ],
    pix_charges: [
      { organization_id: 2, clerk_id: "old-manager", access_until: "2099-01-01T00:00:00Z", source: "pix" },
      { organization_id: "123456789012345678", clerk_id: "manager-1", access_until: "2098-01-01T00:00:00Z", source: "owner_grant" },
      { organization_id: "123456789012345678", clerk_id: "manager-1", access_until: "2097-01-01T00:00:00Z", source: "pix" },
      { organization_id: 2, clerk_id: "manager-2", access_until: "2020-01-01T00:00:00Z", source: "pix" },
    ],
  };
  const filters = [];
  const result = await loadWith({
    user: { publicMetadata: { role: "owner" } },
    db: () => ({
      from(table) {
        return {
          select() { return this; },
          order() { return this; },
          eq(...filter) { filters.push(filter); return this; },
          not(...filter) { filters.push(filter); return this; },
          async range(start, end) { return { data: tables[table].slice(start, end + 1) }; },
        };
      },
    }),
    listUsers: async ({ userId, limit }) => {
      assert.deepEqual([...userId].sort(), ["educator-1", "educator-2", "manager-1", "manager-2"]);
      assert.equal(limit, userId.length);
      return { data: [
        { id: "manager-1", fullName: "Gestor fictício", primaryEmailAddress: { emailAddress: "gestor@example.test" } },
        { id: "educator-1", fullName: "Educador fictício", primaryEmailAddress: { emailAddress: "atual@example.test" } },
      ] };
    },
  });

  assert.equal(result.state, "ready");
  assert.deepEqual(filters, [["plan_id", "manager"], ["organization_id", "is", null], ["access_until", "is", null]]);
  const [active, expired, empty] = result.institutions;
  assert.equal(active.status, "active");
  assert.equal(active.source, "owner_grant");
  assert.equal(active.id, "123456789012345678");
  assert.equal(active.seatLimit, 8);
  assert.equal(active.canExpand, true);
  assert.equal(active.manager.email, "gestor@example.test");
  assert.deepEqual([active.occupied, active.pending, active.available], [1, 1, 6]);
  assert.equal(active.members[0].email, "atual@example.test");
  assert.equal(active.members[0].invitedEmail, "convite@example.test");
  assert.equal(active.members[0].status, "active");
  assert.equal(active.members[1].status, "pending");
  assert.equal(expired.status, "expired");
  assert.equal(expired.members[0].status, "inactive");
  assert.equal(expired.members[0].email, "anterior@example.test");
  assert.equal(empty.status, "none");
  assert.equal(empty.hasManager, false);
  assert.equal(empty.members.length, 0);
  assert.equal(empty.available, 7);
  assert.equal(empty.canExpand, false);
});

test("banco anterior à migração permite consultar sem habilitar ampliação", async () => {
  const orgSelects = [];
  const result = await loadWith({
    user: { publicMetadata: { role: "owner" } },
    db: () => ({
      from(table) {
        let columns;
        return {
          select(selection) { columns = selection; return this; },
          order() { return this; },
          eq() { return this; },
          not() { return this; },
          async range() {
            if (table !== "organizations") return { data: [] };
            orgSelects.push(columns);
            if (columns.includes("educator_seat_limit")) {
              return { error: { code: "42703", message: "column organizations.educator_seat_limit does not exist" } };
            }
            return { data: [{ id: "1", name: "Escola anterior à migração" }] };
          },
        };
      },
    }),
  });
  assert.equal(result.state, "ready");
  assert.deepEqual(orgSelects, ["id::text, name, manager_id, educator_seat_limit", "id::text, name, manager_id"]);
  assert.equal(result.institutions[0].seatLimit, 5);
  assert.equal(result.institutions[0].available, 5);
  assert.equal(result.institutions[0].canExpand, false);
});
