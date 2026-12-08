import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const C = require("../../extension/lib/core.js");
const settings = (patch = {}) => ({ ...C.DEFAULT_SETTINGS, ...patch, limits: { ...C.DEFAULT_SETTINGS.limits, ...(patch.limits || {}) }, hours: { start: 0, end: 24, ...(patch.hours || {}) } });
const noon = new Date(2026, 11, 7, 12, 0).getTime();

test("telefone: normaliza para DDI 55 e recusa lixo", () => {
  assert.equal(C.normalizePhone("(11) 98888-7777"), "5511988887777");
  assert.equal(C.normalizePhone("+55 61 3333-4444"), "556133334444");
  assert.equal(C.normalizePhone("0055 11 98888 7777"), "5511988887777");
  assert.equal(C.normalizePhone("123"), "");
});

test("data-id do WhatsApp: direção, número e grupos ignorados", () => {
  assert.deepEqual(C.parseMessageId("false_5511988887777@c.us_3EB0AA"), { fromMe: false, phone: "5511988887777", jid: "5511988887777", key: "3EB0AA" });
  assert.equal(C.parseMessageId("true_5511988887777@c.us_X").fromMe, true);
  assert.equal(C.parseMessageId("false_120363@g.us_X_5511@c.us"), null);
  assert.equal(C.parseMessageId("false_9988@lid_K").phone, "");
});

test("mesclar mensagens sem duplicar nem guardar vazias", () => {
  const stored = [{ id: "a", dir: "in", text: "Oi" }];
  const { messages, added } = C.mergeMessages(stored, [{ id: "a", dir: "in", text: "Oi" }, { id: "b", dir: "out", text: "Olá!" }, { id: "c", dir: "in", text: "  " }]);
  assert.equal(messages.length, 2);
  assert.deepEqual(added.map((m) => m.id), ["b"]);
});

test("pedido para parar é detectado", () => {
  for (const t of ["Não tenho interesse", "por favor pare de mandar", "me remova da lista", "STOP", "Não quero.", "não quero mais receber"]) assert.ok(C.detectOptOut(t), t);
  for (const t of ["Paraná é longe?", "Quero saber mais", "tenho interesse sim", "não quero perder aula", "dá pra bloquear o celular dos alunos?"]) assert.ok(!C.detectOptOut(t), t);
});

test("prompt inicial leva roteiro e dados; o seguinte, sem roteiro, repete o contexto recente", () => {
  const contact = { phone: "5511988887777", name: "Ana", org: "Escola Alfa EAD", messages: [{ id: "1", dir: "out", text: "Oi Ana" }, { id: "2", dir: "in", text: "Oi, quem é?" }] };
  const first = C.buildPrompt({ settings: settings({ attendant: "Ricardo" }), contact });
  assert.match(first, /Mente Afiada/);
  assert.match(first, /Escola Alfa EAD/);
  assert.match(first, /Contato: Oi, quem é\?/);
  assert.match(first, /Ricardo acompanha/);
  const next = C.buildPrompt({ settings: settings(), contact, sinceIndex: 1 });
  assert.doesNotMatch(next, /Mente Afiada/);
  assert.match(next, /^Conversa no WhatsApp até agora \(Nós = nossa equipe; Contato = a pessoa\):\nNós: Oi Ana\nContato: Oi, quem é\?/);
  assert.match(next, /respondendo à última mensagem do Contato/);
  assert.match(C.buildPrompt({ settings: settings(), contact: { phone: "1", messages: [] } }), /primeira mensagem/);
});

test("resposta da IA: balões e linha ##meta", () => {
  const r = C.parseAiReply("Oi, Ana! Tudo bem?\n\nSou do **Mente Afiada**.\n\n##meta status=interessado; email=Ana@Escola.com.br; proximo=enviar link");
  assert.deepEqual(r.bubbles, ["Oi, Ana! Tudo bem?", "Sou do Mente Afiada."]);
  assert.equal(r.status, "interessado");
  assert.equal(r.email, "ana@escola.com.br");
  assert.equal(r.next, "enviar link");
  const loose = C.parseAiReply("a\n\nb\n\nc\n\nd\n## meta status=inventado; email=");
  assert.equal(loose.bubbles.length, 3);
  assert.equal(loose.status, "");
  assert.equal(C.parseAiReply("Oi\n##meta status=contatado").status, "", "contatado vem do envio real");
  assert.equal(C.parseAiReply("Só texto").bubbles[0], "Só texto");
});

test("auto-envio: só com chave ligada, contato que escreveu por último, horário e limites", () => {
  const contact = { phone: "p", auto: true, status: "conversando", messages: [{ id: "1", dir: "in", text: "oi" }] };
  assert.equal(C.canAutoSend({ settings: settings(), contact, now: noon }).ok, false);
  const on = settings({ autoSend: true });
  assert.equal(C.canAutoSend({ settings: on, contact, now: noon }).ok, true);
  assert.equal(C.canAutoSend({ settings: on, contact: { ...contact, messages: [] }, now: noon }).ok, false, "1ª mensagem nunca é automática");
  assert.equal(C.canAutoSend({ settings: on, contact: { ...contact, optOut: true }, now: noon }).ok, false);
  assert.equal(C.canAutoSend({ settings: on, contact: { ...contact, status: "humano" }, now: noon }).ok, false);
  assert.equal(C.canAutoSend({ settings: on, contact: { ...contact, auto: false }, now: noon }).ok, false);
  assert.equal(C.canAutoSend({ settings: settings({ autoSend: true, hours: { start: 8, end: 11 } }), contact, now: noon }).ok, false);
  const sentLog = Array.from({ length: 6 }, () => ({ phone: "p", at: noon - 60e3 }));
  assert.equal(C.canAutoSend({ settings: on, contact, sentLog, now: noon }).ok, false);
  const dayLog = Array.from({ length: 60 }, (_, i) => ({ phone: `x${i}`, at: noon - 3600e3 * 2 }));
  assert.equal(C.canAutoSend({ settings: on, contact, sentLog: dayLog, now: noon }).ok, false);
});

test("ritmo humano entre 4 s e 45 s, maior para textos longos", () => {
  const short = C.humanDelayMs("oi", "Oi!", () => 0.5);
  const long = C.humanDelayMs("x".repeat(300), "y".repeat(200), () => 0.5);
  assert.ok(short >= 4000 && short < long && long <= 45000);
});

test("próximos contatos: prioridade e limite diário de novos", () => {
  const now = noon;
  const contacts = {
    a: { phone: "a", status: "prospect", messages: [], org: "B" },
    b: { phone: "b", status: "prospect", messages: [], org: "A", score: 5 },
    c: { phone: "c", status: "conversando", messages: [{ dir: "in", text: "?" }] },
    d: { phone: "d", status: "contatado", messages: [{ dir: "out", text: "oi" }], nextFollowUpAt: now - 1 },
    e: { phone: "e", status: "humano", messages: [{ dir: "out", text: "x" }] },
    f: { phone: "f", status: "nao_quer", optOut: true, messages: [{ dir: "in", text: "pare" }] },
  };
  const list = C.suggestNextContacts(contacts, settings({ limits: { newPerDay: 1 } }), now);
  assert.deepEqual(list.map((i) => i.phone), ["e", "c", "d", "b"]);
});

test("retornos: 2 e 5 dias, depois para", () => {
  const s = settings();
  assert.equal(C.nextFollowUpAt({ followUps: 0 }, s, 0), 2 * 86400e3);
  assert.equal(C.nextFollowUpAt({ followUps: 1 }, s, 0), 5 * 86400e3);
  assert.equal(C.nextFollowUpAt({ followUps: 2 }, s, 0), null);
});

test("CSV: importa sem apagar histórico e exporta de volta", () => {
  const rows = C.parseCsv('phone;org;city;notes\n(11) 98888-7777;"Escola ""Beta"" EAD";São Paulo;faculdade\n123;Sem número;;\n');
  assert.equal(rows[0].org, 'Escola "Beta" EAD');
  const existing = { "5511988887777": { phone: "5511988887777", status: "conversando", messages: [{ id: "1", dir: "in", text: "oi" }] } };
  const result = C.importProspects(existing, rows);
  assert.equal(result.updated, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.contacts["5511988887777"].messages.length, 1);
  assert.equal(result.contacts["5511988887777"].status, "conversando");
  const csv = C.toCsv(result.contacts);
  assert.match(csv, /^phone;name;org/);
  assert.equal(C.parseCsv(csv)[0].org, 'Escola "Beta" EAD');
  assert.equal(C.parseCsv("phone,org\n11988887777,X")[0].org, "X");
});

test("abertura: conversa nova pede 1ª mensagem; conversa antiga pede retomada", () => {
  const s = settings();
  const novo = { phone: "p", org: "Colégio Beta Online", city: "Rio de Janeiro", uf: "RJ", messages: [] };
  const first = C.buildPrompt({ settings: s, contact: novo, opening: true });
  assert.match(first, /Mente Afiada/);
  assert.match(first, /Colégio Beta Online/);
  assert.match(first, /Rio de Janeiro\/RJ/);
  assert.match(first, /primeira mensagem/);
  const antigo = { phone: "p", messages: [{ id: "1", dir: "out", text: "Oi" }, { id: "2", dir: "in", text: "Depois vejo" }] };
  assert.match(C.buildPrompt({ settings: s, contact: antigo, opening: true }), /Depois vejo[\s\S]*retomada/);
  const mesmaConversa = C.buildPrompt({ settings: s, contact: antigo, sinceIndex: 2, opening: true });
  assert.doesNotMatch(mesmaConversa, /O que o Mente Afiada oferece/);
  assert.match(mesmaConversa, /Contato: Depois vejo\n\nEscreva uma mensagem de retomada/);
});

test("contexto: todo pedido leva no máximo as últimas 20 mensagens e avisa o corte", () => {
  const messages = Array.from({ length: 30 }, (_, i) => ({ id: String(i), dir: i % 2 ? "in" : "out", text: `msg ${i}` }));
  const prompt = C.buildPrompt({ settings: settings(), contact: { phone: "p", messages }, sinceIndex: 25 });
  assert.match(prompt, /só as últimas 20 de 30 mensagens/);
  assert.doesNotMatch(prompt, /msg 9\b/);
  assert.match(prompt, /Nós: msg 10\n[\s\S]*Contato: msg 29/);
});

test("mensagem enviada pela extensão nunca conta como resposta do contato (mesmo sem emoji e com espaços)", () => {
  const sentTexts = C.rememberSent({}, ["Oi, Vilma! 😊 Tudo bem?", "Que bacana, fico feliz!"], 1000);
  const marked = C.markOwnMessages([
    { id: "a", dir: "in", text: "Oi, Vilma!  Tudo bem?" },
    { id: "b", dir: "in", text: "Sim" },
    { id: "c", dir: "out", text: "Que bacana, fico feliz!" },
  ], sentTexts);
  assert.deepEqual(marked.map((m) => m.dir), ["out", "in", "out"]);
  const old = C.rememberSent({ sentTexts: [{ key: "antigo", at: 0 }] }, ["novo"], 8 * 86400e3);
  assert.deepEqual(old.map((e) => e.key), ["novo"], "esquece textos com mais de 7 dias");
});

test("texto cortado no envio é detectado; emoji ausente e formatação não contam", () => {
  assert.equal(C.looksTruncated("Que bacana,", "Que bacana, Vilma! Fico feliz que tenha gostado."), true);
  assert.equal(C.looksTruncated("Me diz uma coisa,", "Me diz uma coisa, você já usa quizzes nas aulas?"), true);
  assert.equal(C.looksTruncated("Oi", "Oi 😊"), false);
  assert.equal(C.looksTruncated("Oi, Vilma! Tudo bem?", "Oi, Vilma!\nTudo bem?"), false);
  assert.equal(C.looksTruncated("Outra coisa", "Oi, Vilma!"), false);
});

test("resposta da IA: aviso da página ('O Claude respondeu:') não vira balão", () => {
  const raw = "O Claude respondeu: Oi, Vilma!\n\nOi, Vilma! Tudo bem?\n\nQuer experimentar nas suas aulas?\n##meta status=conversando; email=; proximo=x";
  assert.deepEqual(C.parseAiReply(raw).bubbles, ["Oi, Vilma! Tudo bem?", "Quer experimentar nas suas aulas?"]);
  assert.deepEqual(C.parseAiReply("ChatGPT disse:\nOlá, Ana!").bubbles, ["Olá, Ana!"]);
  assert.deepEqual(C.parseAiReply("O Claude é ótimo, disse a professora: vamos testar?").bubbles, ["O Claude é ótimo, disse a professora: vamos testar?"], "frase comum não é cortada");
});

test("marca ##inicio: só o que vem depois dela vira mensagem (resumo de raciocínio fica de fora)", () => {
  const raw = "O Claude respondeu: Que ótimo, Vilma!\nIdentificando quem está enviando as mensagens\n##inicio\nQue ótimo, Vilma! 😊\n\nMe passa o e-mail?\n##meta status=interessado; email=; proximo=receber e-mail";
  const r = C.parseAiReply(raw);
  assert.deepEqual(r.bubbles, ["Que ótimo, Vilma! 😊", "Me passa o e-mail?"]);
  assert.equal(r.status, "interessado");
  assert.match(C.buildPrompt({ settings: settings(), contact: { phone: "p", messages: [{ id: "1", dir: "in", text: "Oi" }] } }), /primeira linha da sua resposta é exatamente ##inicio/);
  assert.match(C.buildPrompt({ settings: settings(), contact: { phone: "p", messages: [{ id: "1", dir: "in", text: "Oi" }] }, sinceIndex: 1 }), /comece com a linha ##inicio e termine com a linha ##meta/);
});

test("avisos do WhatsApp não entram na conversa nem no pedido à IA", () => {
  for (const t of ["Você programou uma mensagem.", "Esta mensagem foi apagada", "You deleted this message"]) assert.ok(C.isSystemNotice(t), t);
  for (const t of ["Você programou a aula de amanhã?", "To com medo", "Sim"]) assert.equal(C.isSystemNotice(t), t.startsWith("Você programou"), t);
  const { messages } = C.mergeMessages([], [{ id: "1", dir: "in", text: "Você programou uma mensagem." }, { id: "2", dir: "in", text: "To com medo" }]);
  assert.deepEqual(messages.map((m) => m.text), ["To com medo"]);
  const prompt = C.buildPrompt({ settings: settings(), contact: { phone: "p", messages: [{ id: "a", dir: "in", text: "Você programou uma mensagem." }, { id: "b", dir: "in", text: "Oi" }] }, sinceIndex: 1 });
  assert.doesNotMatch(prompt, /programou/);
});

test("roteiro: convida a conhecer e pergunta da plataforma atual; teste de 15 dias só com interesse claro", () => {
  assert.match(C.DEFAULT_SCRIPT, /convidando a pessoa a conhecer a plataforma/);
  assert.match(C.DEFAULT_SCRIPT, /já usa alguma plataforma gamificada/);
  assert.match(C.DEFAULT_SCRIPT, /Não ofereça o teste gratuito de 15 dias do plano Educador Pro logo de início/);
  assert.doesNotMatch(C.DEFAULT_SCRIPT, /e oferecer 1 mês de teste/);
  assert.match(C.DEFAULT_SCRIPT, /##meta status=/, "formato da resposta mantido");
});

test("roteiro salvo igual ao padrão antigo vira o novo; roteiro editado por você é mantido", () => {
  const legacy = C.DEFAULT_SCRIPT.replace(/Objetivo: despertar[\s\S]*?sign-up\.(?=\n\nComo escrever)/, "Objetivo: entender a realidade da escola, mostrar como o Mente Afiada ajuda (engajamento nas aulas EAD e presenciais, revisão, avaliação rápida) e oferecer 1 mês de teste. Se a pessoa aceitar, peça o e-mail que ela vai usar no cadastro em https://menteafiada.net/sign-up.");
  assert.notEqual(legacy, C.DEFAULT_SCRIPT);
  assert.equal(C.resolveSettings({ script: legacy }).script, C.DEFAULT_SCRIPT);
  assert.equal(C.resolveSettings({ script: legacy.replaceAll("\n", "\r\n") + "\n" }).script, C.DEFAULT_SCRIPT, "quebras de linha do Windows");
  const mine = legacy + "\n- Sempre cite a Escola Alfa.";
  assert.equal(C.resolveSettings({ script: mine }).script, mine);
  assert.equal(C.resolveSettings({}).script, C.DEFAULT_SCRIPT);
});

test("Nova conversa na IA: do zero, sem as mensagens anteriores do contato", () => {
  const old = [{ id: "1", dir: "out", text: "O Claude respondeu: Oi" }, { id: "2", dir: "in", text: "Sim" }];
  const reset = { phone: "p", name: "Vilma", messages: old, contextReset: { afterId: "2", at: 1 } };
  assert.deepEqual(C.contextMessages(reset), []);
  const opening = C.buildPrompt({ settings: settings(), contact: reset, opening: true });
  assert.match(opening, /primeira mensagem de abordagem/);
  assert.doesNotMatch(opening, /O Claude respondeu|Contato: Sim/);
  const later = { ...reset, messages: [...old, { id: "3", dir: "out", text: "Oi, Vilma!" }, { id: "4", dir: "in", text: "Oi! Quem é?" }] };
  assert.deepEqual(C.contextMessages(later).map((m) => m.id), ["3", "4"]);
  const reply = C.buildPrompt({ settings: settings(), contact: later });
  assert.match(reply, /Nós: Oi, Vilma!\nContato: Oi! Quem é\?/);
  assert.doesNotMatch(reply, /Contato: Sim/);
  assert.deepEqual(C.contextMessages({ messages: old.slice(1), contextReset: { afterId: "0" } }).map((m) => m.id), ["2"], "corte já fora do histórico: tudo o que restou é mais novo");
});

test("auto-envio responde no máximo uma vez a cada mensagem do contato", () => {
  const noon = new Date(2026, 0, 5, 12).getTime();
  const on = settings({ autoSend: true });
  const contact = { phone: "p", messages: [{ id: "1", dir: "out", text: "Oi" }, { id: "2", dir: "in", text: "Sim" }] };
  assert.equal(C.canAutoSend({ settings: on, contact, now: noon }).ok, true);
  const answered = C.canAutoSend({ settings: on, contact: { ...contact, autoAnsweredFor: "2" }, now: noon });
  assert.equal(answered.ok, false);
  assert.match(answered.reason, /já foi respondida/);
});

test("backup diário: CSV completo, ordenado por estrelas e protegido contra fórmula", () => {
  const csv = C.backupCsv({
    a: { phone: "5521900000001", org: "Escola A", score: 3, status: "prospect" },
    b: { phone: "5521900000002", org: "=Escola B", score: 5, status: "conversando", firstContactAt: Date.UTC(2026, 11, 7, 12), messages: [{ id: "1", dir: "out", text: "Oi" }, { id: "2", dir: "in", text: "Olá; tudo bem?" }] },
  });
  const lines = csv.split("\r\n");
  assert.equal(lines[0], C.BACKUP_FIELDS.join(";"));
  assert.match(lines[1], /^5521900000002;'=Escola B;/);
  assert.match(lines[1], /2026-12-07T12:00:00\.000Z/);
  assert.match(lines[1], /;2;"Recebida: Olá; tudo bem\?"$/);
  assert.match(lines[2], /^5521900000001;Escola A;/);
  assert.match(C.localDay(new Date(2026, 0, 5, 10).getTime()), /^2026-01-05$/);
  assert.equal(C.DEFAULT_SETTINGS.dailyBackup, true);
});

test("acompanhamento: só catálogo ou contato adicionado; adicionado começa sem auto-envio", () => {
  assert.equal(C.isTracked({ phone: "5521900000001", org: "Escola" }), true, "catálogo antigo (com org)");
  assert.equal(C.isTracked({ phone: "5521900000002", tracked: true }), true);
  assert.equal(C.isTracked({ phone: "5521900000003", name: "Pessoal" }), false);
  assert.equal(C.isTracked(undefined), false);
  const { contacts, removed } = C.pruneUntracked({
    a: { phone: "a", org: "Escola" }, b: { phone: "b", name: "Mãe" }, c: { phone: "c", tracked: true },
  });
  assert.deepEqual(Object.keys(contacts).sort(), ["a", "c"]);
  assert.deepEqual(removed, ["b"]);
  const t = C.trackContact({}, { phone: "5521911112222", name: "Teste", messages: [{ id: "1", dir: "out", text: "Oi" }, { id: "2", dir: "in", text: "Olá" }] }, 1000);
  assert.equal(t.auto, false);
  assert.equal(t.tracked, true);
  assert.equal(t.status, "conversando");
  assert.equal(t.messages.length, 2);
  assert.equal(t.lastIncomingAt > t.lastOutgoingAt, true, "quem falou por último é o contato");
  assert.equal(C.trackContact({}, { phone: "5521911113333", messages: [] }).status, "prospect");
  const cat = C.mergeCatalog({}, [{ phone: "5521977776666", org: "Escola Nova", stars: 4 }]).contacts;
  assert.equal(cat["5521977776666"].tracked, true);
});

test("identificador novo do WhatsApp (só a chave): direção pela pista do balão", () => {
  assert.deepEqual(C.parseMessageIdLoose("3EB0AAAA1111BBBB2222", true), { fromMe: true, phone: "", jid: "", key: "3EB0AAAA1111BBBB2222" });
  assert.equal(C.parseMessageIdLoose("3A9C0000C1111E2EC333", false).fromMe, false);
  assert.equal(C.parseMessageIdLoose("3A9C0000C1111E2EC333", null), null, "sem pista, descarta");
  assert.equal(C.parseMessageIdLoose("false_5527900000000@c.us_ABC", true).fromMe, false, "formato antigo continua valendo");
});
