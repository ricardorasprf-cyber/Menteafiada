import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const connection = new URL(process.env.QA_PIX_DISPOSABLE_DATABASE_URL ?? "");
assert.ok(["postgres:", "postgresql:"].includes(connection.protocol));
assert.equal(connection.hostname, "127.0.0.1", "Use um PostgreSQL local descartável");
assert.equal(connection.pathname, "/qa_pix_disposable");
assert.equal(connection.search, "", "Use uma URL local sem parâmetros adicionais");
const { Client } = createRequire(import.meta.url)("pg");
const clients = Array.from({ length: 3 }, () => new Client({
  connectionString: connection.href,
  connectionTimeoutMillis: 3_000,
  statement_timeout: 8_000,
}));
const [control, first, second] = clients;
const migration = await readFile(
  new URL("../../supabase/migrations/20261125200000_qa_pix_settlement.sql", import.meta.url),
  "utf8",
);
const confirm = "select public.confirm_qa_pix_charge($1,$2,$3,$4) as result";
const charge = ["qa-pix-reference", "ORDTSTSYNTHETIC", "PAYTSTSYNTHETIC", 5000];

try {
  await Promise.all(clients.map((client) => client.connect()));
  const { rows: [database] } = await control.query(`
    select inet_server_addr()::text as server,
           current_database() as name,
           exists (select from pg_tables where schemaname = 'public') as has_tables,
           exists (select from pg_roles where rolname in ('anon', 'authenticated', 'service_role')) as has_roles
  `);
  assert.equal(database.server, "127.0.0.1/32");
  assert.equal(database.name, "qa_pix_disposable");
  assert.equal(database.has_tables || database.has_roles, false, "O cluster deve ser novo");
  await control.query(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create table public.payment_transactions (
      clerk_id text, payer_name text, payer_email text, plan_id text, plan_name text,
      billing_cycle text, payment_method text, gateway_provider text,
      gateway_tx_id text unique, gross_amount numeric, gateway_fee numeric,
      net_amount numeric, status text, paid_at timestamptz
    );
    grant select on public.payment_transactions to public, anon, authenticated;
  `);
  await control.query(migration);
  await control.query(`
    insert into public.qa_pix_charges
      (external_reference, order_id, clerk_id, payer_name, expected_cents)
    values ($1, $2, 'user_synthetic', 'Conta sintética', $3)
  `, [charge[0], charge[1], charge[3]]);

  await first.query("begin; set local role service_role");
  await second.query("set role service_role");
  const firstResult = await first.query(confirm, charge);
  assert.equal(firstResult.rows[0].result, "confirmed");
  const { rows: [{ pid }] } = await second.query("select pg_backend_pid() as pid");
  const retry = second.query(confirm, charge).then(
    (result) => ({ status: result.rows[0].result }),
    (error) => ({ error }),
  );

  let blocked = false;
  for (let attempt = 0; attempt < 50 && !blocked; attempt++) {
    const result = await control.query("select cardinality(pg_blocking_pids($1)) > 0 as blocked", [pid]);
    blocked = result.rows[0].blocked;
    if (!blocked) await delay(20);
  }
  assert.ok(blocked, "A segunda sessão deve aguardar a primeira transação");
  await first.query("commit");
  assert.deepEqual(await retry, { status: "already_confirmed" });

  const { rows: [effects] } = await control.query(`
    select count(*)::int as transactions, max(gross_amount)::numeric(10,2) as gross,
           (select count(*)::int from public.qa_pix_charges
              where access_until = paid_at + interval '1 year') as annual_access
    from public.payment_transactions
  `);
  assert.deepEqual(effects, { transactions: 1, gross: "50.00", annual_access: 1 });

  for (const role of ["anon", "authenticated"]) {
    await control.query(`set role ${role}`);
    await assert.rejects(control.query("select * from public.payment_transactions"), { code: "42501" });
    await assert.rejects(control.query(confirm, charge), { code: "42501" });
    await control.query("reset role");
  }
  console.log("Duas sessões concorrentes confirmadas: uma transação e uma vigência anual.");
} finally {
  await first.query("rollback").catch(() => {});
  await Promise.allSettled(clients.map((client) => client.end()));
}
