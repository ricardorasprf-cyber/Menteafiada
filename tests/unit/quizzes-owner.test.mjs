import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { quizToolsCopy } from "../../src/locales/quizToolsCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const DEMO = "11111111-1111-1111-1111-111111111111";

test("sala com o quiz de exemplo grava o quiz quando ele existe no banco", () => {
  const live = read("src/app/api/game/live/route.js");
  assert.doesNotMatch(live, /quizId === DEMO_QUIZ_ID\) return \{ quizId: null \}/, "o id de exemplo não pode zerar o quiz antes da consulta");
  assert.match(live, /if \(data\) return \{ quizId: data\.id \};\s*\/\/[^\n]*\n\s*return quizId === DEMO_QUIZ_ID \? \{ quizId: null \}/);
});

test("perguntas do quiz de exemplo liberadas para quem apresenta", () => {
  const route = read("src/app/api/quizzes/route.js");
  assert.match(route, new RegExp(`DEMO_QUIZ_ID = "${DEMO}"`));
  assert.match(route, /quiz\.is_official \|\| quiz\.id === DEMO_QUIZ_ID;/);
});

test("aba Todos só para o proprietário, sem edição de quizzes alheios", () => {
  const page = read("src/app/dashboard/quizzes/page.js");
  assert.match(page, /const isPlatformOwner = userRole === "owner";/);
  assert.match(page, /\{isPlatformOwner && \(\s*<button\s+type="button"\s+data-testid="quiz-tab-all"/);
  assert.match(page, /activeTab === "all" && !isPlatformOwner\) \{\s*query = query\.eq\("created_by", currentUserId\)/);
  assert.match(page, /const isCreatorOfQuiz = selectedQuiz\?\.created_by === currentUserId;/);
  for (const key of ["qz_tab_all", "qz_tab_all_title", "qz_no_author"]) assert.equal(quizToolsCopy[key]?.length, 4, key);
});

test("painel do professor lista só os próprios, públicos e oficiais (proprietário vê todos)", () => {
  const host = read("src/app/game/host/page.js");
  assert.match(host, /if \(userRole !== "owner"\) \{/);
  assert.match(host, /created_by\.eq\.\$\{user\.id\},is_public\.eq\.true,is_official\.eq\.true/);
  assert.match(host, /query\.or\("is_public\.eq\.true,is_official\.eq\.true"\)/);
});

test("proprietário exclui quiz de outro autor com aviso do que some junto", () => {
  const page = read("src/app/dashboard/quizzes/page.js");
  assert.match(page, /\(activeTab === "my" \|\| \(activeTab === "all" && isPlatformOwner\)\) && \(\s*<button\s+data-testid="quiz-delete"/);
  assert.match(page, /t\("qz_owner_delete_confirm", \{ title: quiz\.title \|\| "—", author: quiz\.author_name \|\| t\("qz_no_author"\) \}\)/);
  assert.match(read("src/app/api/quizzes/route.js"), /if \(quiz\.created_by !== requester\.userId && !requester\.isOwner\) return \{ error: fail\("forbidden", 403\) \};/);
  assert.match(quizToolsCopy.qz_owner_delete_confirm[0], /salas e partidas/);
});
