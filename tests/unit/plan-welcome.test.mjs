import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { WELCOME_PLANS, welcomePlanKey } from "../../src/lib/planWelcome.js";
import { PIX_GATEWAY_EVERY, PIX_POLL_MAX_MS, pixChargeStatus, pixPollStep } from "../../src/lib/pixStatus.js";
import { plansCopy } from "../../src/locales/plansCopy.js";
import { interfaceCopy } from "../../src/locales/interfaceCopy.js";

const page = await readFile(new URL("../../src/app/planos/page.js", import.meta.url), "utf8");

function cardFeatures(id) {
  const start = page.indexOf(`id: "${id}"`);
  const block = page.slice(page.indexOf("features: [", start), page.indexOf("]", page.indexOf("features: [", start)));
  return [...block.matchAll(/"(plans_feature_[a-z0-9_]+)"/g)].map((m) => m[1]);
}

test("boas-vindas repetem os itens dos cartões de /planos", () => {
  for (const id of Object.keys(WELCOME_PLANS)) {
    assert.deepEqual(WELCOME_PLANS[id].features, cardFeatures(id), id);
  }
});

test("boas-vindas: textos e nomes nos 4 idiomas", () => {
  for (const plan of Object.values(WELCOME_PLANS)) {
    for (const key of [plan.name, ...plan.features, ...plan.actions.map((a) => a.label)]) {
      assert.equal(interfaceCopy[key]?.length, 4, key);
    }
  }
  for (const key of Object.keys(plansCopy).filter((k) => k.startsWith("plans_welcome_") || k.startsWith("plans_pix_auto") || k === "plans_pix_confirmed")) {
    assert.equal(plansCopy[key].length, 4, key);
  }
});

test("cobrança paga de escola abre as boas-vindas do Institucional", () => {
  assert.equal(welcomePlanKey("manager"), "institutional");
  assert.equal(welcomePlanKey("student_pro"), "student_pro");
  assert.equal(welcomePlanKey("free"), null);
});

test("situação da cobrança: paga, pendente ou encerrada", () => {
  assert.deepEqual(pixChargeStatus({ access_until: "2027-01-01", pending: false }), { status: "paid", accessUntil: "2027-01-01" });
  assert.deepEqual(pixChargeStatus({ access_until: null, pending: true }), { status: "pending" });
  assert.deepEqual(pixChargeStatus({ access_until: null, pending: false }), { status: "closed" });
  assert.equal(pixChargeStatus(null), null);
});

test("verificação automática: banco a cada 3 s, Mercado Pago a cada 15 s, para depois de 30 min", () => {
  const steps = [1, 2, 3, 4, 5, 6, 10].map((tick) => pixPollStep(tick, tick * 3000));
  assert.deepEqual(steps, ["database", "database", "database", "database", "gateway", "database", "gateway"]);
  assert.equal(PIX_GATEWAY_EVERY * 3, 15);
  assert.equal(pixPollStep(7, PIX_POLL_MAX_MS), "stop");
});
