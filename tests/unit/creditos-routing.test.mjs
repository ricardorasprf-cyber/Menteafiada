import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import nextTesting from "next/experimental/testing/server.js";
import nextConfig from "../../next.config.mjs";

const { unstable_doesMiddlewareMatch, unstable_getResponseFromNextConfig, getRedirectUrl } =
  nextTesting;
const middleware = readFileSync(new URL("../../src/middleware.js", import.meta.url), "utf8");
// Lê o matcher literal sem carregar o runtime do Clerk.
const matcher = middleware.match(/export const config = \{\s*matcher:\s*(\[[^\n]*\n[\s\S]*?\n\s*\]),/);
assert.ok(matcher, "O middleware deve exportar um matcher literal");
const config = { matcher: JSON.parse(matcher[1].replace(/,\s*\]$/, "]")) };

test("somente os caminhos exatos de créditos ficam fora do middleware", () => {
  for (const url of ["/creditos.txt", "/quiz/creditos.txt", "/quiz/creditos.txt?v=1"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig, url }), false, url);
  }
  for (const url of [
    "/outro.txt",
    "/quiz/outro.txt",
    "/quiz/creditosXtxt",
    "/quiz/creditos.txt/privado",
    "/dashboard",
    "/api/creditos.txt",
  ]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig, url }), true, url);
  }
});

test("a URL curta redireciona para o arquivo público de créditos", async () => {
  const response = await unstable_getResponseFromNextConfig({
    nextConfig,
    url: "https://example.test/creditos.txt",
  });
  assert.equal(response.status, 307);
  assert.equal(getRedirectUrl(response), "https://example.test/quiz/creditos.txt");
  assert.match(
    readFileSync(new URL("../../public/quiz/creditos.txt", import.meta.url), "utf8"),
    /Wikimedia Commons/,
  );
});
