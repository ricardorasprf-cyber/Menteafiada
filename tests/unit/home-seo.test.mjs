import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { homeCopy } from "../../src/locales/homeCopy.js";
import { interfaceCopy } from "../../src/locales/interfaceCopy.js";
import { dictionaries } from "../../src/locales/dictionaries.js";
import { PRIVATE_PATHS, PUBLIC_PAGES, SITE_URL } from "../../src/lib/site.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("textos da página inicial têm os 4 idiomas", () => {
  for (const [key, row] of Object.entries(homeCopy)) {
    assert.equal(row.length, 4, key);
    for (const text of row) assert.ok(typeof text === "string" && text.trim(), key);
  }
});

test("toda chave usada na página inicial existe no dicionário", () => {
  const source = read("src/app/HomeClient.js");
  const keys = new Set([...source.matchAll(/\bt\("([a-z0-9_]+)"/g), ...source.matchAll(/"(landing_[a-z0-9_]+)"/g)].map((m) => m[1]));
  assert.ok(keys.size > 30);
  for (const key of keys) assert.ok(interfaceCopy[key] || dictionaries.pt[key], `chave ausente: ${key}`);
});

test("o resumo do plano grátis usa os números do planLimits", () => {
  for (const name of ["quizzes", "rooms", "players"]) {
    for (const text of homeCopy.landing_plans_desc) assert.ok(text.includes(`{${name}}`), name);
  }
});

test("sitemap só tem páginas públicas e o robots fecha as privadas", () => {
  assert.equal(SITE_URL, "https://menteafiada.net");
  const paths = PUBLIC_PAGES.map((page) => page.path);
  assert.deepEqual(paths, ["/", "/arena", "/planos", "/game/play"]);
  for (const privatePath of PRIVATE_PATHS) {
    assert.ok(!paths.some((path) => path !== "/" && path.startsWith(privatePath)), privatePath);
  }
  for (const required of ["/dashboard", "/api/", "/game/host", "/sign-in"]) assert.ok(PRIVATE_PATHS.includes(required), required);
});

test("robots, sitemap e imagem de compartilhamento ficam fora do login", () => {
  const middleware = read("src/middleware.js");
  for (const route of ['"/robots.txt"', '"/sitemap.xml"', '"/opengraph-image(.*)"']) assert.ok(middleware.includes(route), route);
});
