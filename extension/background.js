// Service worker: liga o WhatsApp Web à IA escolhida, guarda as conversas por número e aplica o auto-envio.
importScripts("lib/core.js");
const C = globalThis.MACore;

chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function load() {
  const data = await chrome.storage.local.get(["settings", "contacts", "pending", "sentLog", "log"]);
  const settings = C.resolveSettings(data.settings || {});
  return { settings, contacts: data.contacts || {}, pending: data.pending || {}, sentLog: data.sentLog || [], log: data.log || [] };
}

// Escritas em série para não perder atualização entre eventos simultâneos.
let writing = Promise.resolve();
function update(mutator) {
  const run = writing.then(async () => {
    const state = await load();
    const result = await mutator(state);
    const now = Date.now();
    await chrome.storage.local.set({
      contacts: state.contacts,
      pending: state.pending,
      sentLog: state.sentLog.filter((e) => e.at > now - 2 * 86400e3),
      log: state.log.slice(-300),
    });
    return result;
  });
  writing = run.catch(() => {});
  return run;
}

// Registro local (aba Registro) e evento do contato, que vai para o painel do proprietário na sincronização.
function addLog(state, phone, text, kind = "note") {
  const at = Date.now();
  state.log.push({ at, phone, text });
  const contact = state.contacts[phone];
  if (contact) {
    contact.events = [...(contact.events || []), { kind, text, at }].slice(-50);
    touch(contact);
  }
}
// Marca o contato como alterado desde a última sincronização.
const touch = (contact) => { contact.rev = (contact.rev || 0) + 1; scheduleSync(); };

// ---------- WhatsApp ----------
let waTabId = null;

// O Edge desliga o service worker quando ele fica parado e a aba guardada se perde: procura de novo e reconecta.
async function getWaTab() {
  if (waTabId && await chrome.tabs.get(waTabId).catch(() => null)) return waTabId;
  const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
  const tab = tabs.find((t) => t.active) || tabs[0];
  if (!tab) return null;
  waTabId = tab.id;
  const alive = await chrome.tabs.sendMessage(tab.id, { type: "wa-read" }).catch(() => undefined);
  if (alive === undefined) await chrome.scripting?.executeScript({ target: { tabId: tab.id }, files: ["lib/core.js", "content/whatsapp.js"] }).catch(() => {});
  return waTabId;
}
const debounce = new Map();

// O WhatsApp nem sempre mostra o número: conversa vazia de contato salvo, ou identificador oculto "lid".
// Nesses casos usa o número que o painel mandou abrir (mesmo nome no cabeçalho) e guarda o apelido lid → número.
async function resolvePhone(raw, name) {
  if (/^\d+$/.test(raw)) return raw;
  const { aliases = {} } = await chrome.storage.local.get("aliases");
  if (raw && aliases[raw]) return aliases[raw];
  const { opening } = await chrome.storage.session.get("opening");
  if (name && opening && Date.now() - opening.at < 30 * 60e3 && (!opening.name || opening.name === name)) {
    if (!opening.name) await chrome.storage.session.set({ opening: { ...opening, name } });
    if (raw) await chrome.storage.local.set({ aliases: { ...aliases, [raw]: opening.phone } });
    return opening.phone;
  }
  return raw;
}

async function onChat(message, tabId) {
  waTabId = tabId;
  const { name, messages } = message;
  const raw = message.phone || "";
  const phone = await resolvePhone(raw, name);
  if (!phone) {
    await chrome.storage.session.set({ current: null });
    return;
  }
  // Conversa fora do catálogo e não adicionada por você: não lê, não guarda e não sincroniza.
  const { contacts = {} } = await chrome.storage.local.get("contacts");
  const tracked = C.isTracked(contacts[phone]);
  await chrome.storage.session.set({ current: { phone, name, raw, tracked } });
  if (!tracked) return;
  const askNow = await update((state) => {
    const now = Date.now();
    const contact = state.contacts[phone];
    if (!C.isTracked(contact)) return false;
    if (name && !contact.name) contact.name = name;
    const { messages: merged, added } = C.mergeMessages(contact.messages, C.markOwnMessages(messages, contact.sentTexts));
    contact.messages = merged.slice(-400);
    const incoming = added.filter((m) => m.dir === "in");
    const outgoing = added.filter((m) => m.dir === "out");
    if (outgoing.length && !contact.firstContactAt) contact.firstContactAt = now;
    // Mensagens lidas juntas: a ordem da conversa decide quem falou por último.
    const lastIsIn = added.at(-1)?.dir === "in";
    if (outgoing.length) contact.lastOutgoingAt = lastIsIn ? now - 1 : now;
    if (added.length || !state.contacts[phone]) touch(contact);
    if (outgoing.length && contact.status === "prospect") contact.status = "contatado";
    if (incoming.length) {
      contact.lastIncomingAt = lastIsIn ? now : now - 1;
      contact.nextFollowUpAt = null;
      contact.followUps = 0;
      if (["prospect", "contatado", "sem_resposta"].includes(contact.status)) contact.status = "conversando";
      if (incoming.some((m) => C.detectOptOut(m.text))) {
        contact.optOut = true;
        contact.status = "nao_quer";
        contact.auto = false;
        delete state.pending[phone];
        addLog(state, phone, "Pediu para não receber mensagens: auto-envio desligado.", "opt_out");
      }
    } else if (outgoing.length && C.lastMessage(contact)?.dir === "out") {
      contact.nextFollowUpAt = C.nextFollowUpAt(contact, state.settings, now);
    }
    state.contacts[phone] = contact;
    // Contato respondeu: pede a sugestão sozinho (o auto-envio decide depois se ela sai sozinha).
    const last = C.lastMessage(contact);
    const wants = state.settings.autoSuggest !== false || (state.settings.autoSend && contact.auto !== false);
    return incoming.length > 0 && wants && !contact.optOut && C.awaitingReply(contact) && state.pending[phone]?.forMsg !== last?.id;
  });
  if (askNow) {
    // Espera alguns segundos: a pessoa costuma mandar várias mensagens seguidas.
    clearTimeout(debounce.get(phone));
    debounce.set(phone, setTimeout(() => enqueue(phone, "reply"), 6000));
  }
}

// "Acompanhar este contato": passa a ler, guardar e sincronizar a conversa aberta.
async function trackCurrent(number) {
  const { current } = await chrome.storage.session.get("current");
  if (!current) throw new Error("Abra uma conversa no WhatsApp Web.");
  let phone = /^\d+$/.test(current.phone) ? current.phone : C.normalizePhone(number);
  if (!phone) throw new Error("Informe o número com DDD: o WhatsApp não mostra o número desta conversa.");
  if (current.raw && current.raw !== phone) {
    const { aliases = {} } = await chrome.storage.local.get("aliases");
    await chrome.storage.local.set({ aliases: { ...aliases, [current.raw]: phone } });
  }
  const tab = await getWaTab();
  const chat = tab ? await chrome.tabs.sendMessage(tab, { type: "wa-read" }).catch(() => null) : null;
  await update((state) => {
    const contact = C.trackContact(state.contacts, { phone, name: current.name, messages: chat?.messages || [] });
    state.contacts[phone] = contact;
    touch(contact);
    addLog(state, phone, "Contato adicionado ao acompanhamento (auto-envio desligado).", "note");
  });
  await chrome.storage.session.set({ current: { ...current, phone, tracked: true } });
  return { ok: true, phone };
}

// Na atualização, apaga conversas guardadas que não são do catálogo nem foram adicionadas por você.
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get("settings").then(({ settings }) => {
    if (settings?.script && C.upgradeScript(settings.script) !== settings.script) {
      chrome.storage.local.set({ settings: { ...settings, script: C.DEFAULT_SCRIPT } });
    }
  }).catch(() => {});
  // Reconecta as abas do WhatsApp Web já abertas, sem precisar atualizar a página.
  chrome.tabs.query({ url: "https://web.whatsapp.com/*" }).then((tabs) => Promise.all(tabs.map((tab) =>
    chrome.scripting?.executeScript({ target: { tabId: tab.id }, files: ["lib/core.js", "content/whatsapp.js"] }).catch(() => {})))).catch(() => {});
  chrome.tabs.query({ url: ["https://chatgpt.com/*", "https://gemini.google.com/*", "https://claude.ai/*"] }).then((tabs) => Promise.all(tabs.map((tab) =>
    chrome.scripting?.executeScript({ target: { tabId: tab.id }, files: ["content/ai.js"] }).catch(() => {})))).catch(() => {});
  update((state) => {
    // Registros antigos eram por balão: descarta para os limites passarem a contar respostas.
    state.sentLog = state.sentLog.filter((e) => e.reply);
    const { contacts, removed } = C.pruneUntracked(state.contacts);
    state.contacts = contacts;
    for (const phone of removed) delete state.pending[phone];
    state.log = state.log.filter((e) => !removed.includes(e.phone));
  }).catch(() => {});
});

// Contatos com envio em andamento: nenhum pedido novo à IA até o envio terminar (evita respostas em ciclo).
const sending = new Map();
const isSending = (phone) => (sending.get(phone) || 0) > Date.now();

async function sendToWhatsApp(phone, bubbles, incomingText, auto) {
  if (!await getWaTab()) throw new Error("Abra o WhatsApp Web.");
  if (isSending(phone)) throw new Error("Já há um envio em andamento para este contato.");
  const delays = bubbles.map((b, i) => C.humanDelayMs(i === 0 ? incomingText : "", b));
  // Guarda os textos antes de enviar: a leitura da conversa acontece logo depois do clique.
  await update((state) => {
    const c = state.contacts[phone];
    if (c) c.sentTexts = C.rememberSent(c, bubbles);
  });
  sending.set(phone, Date.now() + delays.reduce((a, b) => a + b, 0) + bubbles.length * 15000);
  try {
    await chrome.tabs.sendMessage(waTabId, { type: "wa-send", phone, name: await chatName(phone), bubbles, delays, auto });
  } catch (error) {
    sending.delete(phone);
    throw error;
  }
}

async function waitWhileSending(phone, timeoutMs = 180000) {
  const end = Date.now() + timeoutMs;
  while (isSending(phone) && Date.now() < end) await sleep(1000);
}

// Nome no cabeçalho da conversa aberta, para conferir a conversa quando o WhatsApp não mostra o número.
async function chatName(phone) {
  const { current } = await chrome.storage.session.get("current");
  return current?.phone === phone ? current.name || "" : "";
}

// ---------- IA ----------
const aiTabs = {};

async function waitForTab(tabId, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  let misses = 0, injected = false;
  while (Date.now() < end) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) throw new Error("A aba da IA foi fechada.");
    if (tab.status === "complete") {
      const ping = await chrome.tabs.sendMessage(tabId, { type: "ai-ping" }).catch(() => null);
      if (ping?.ready) return ping;
      // Aba aberta antes da extensão ser carregada ou recarregada: injeta o script de novo.
      if (!ping && ++misses >= 2 && !injected) {
        injected = true;
        await chrome.scripting?.executeScript({ target: { tabId }, files: ["content/ai.js"] }).catch(() => {});
      }
    }
    await sleep(800);
  }
  throw new Error("A página da IA não respondeu. Confira se você está logado nela.");
}

async function openAiTab(providerKey, url) {
  const provider = C.PROVIDERS[providerKey];
  let tabId = aiTabs[providerKey];
  let tab = tabId ? await chrome.tabs.get(tabId).catch(() => null) : null;
  if (!tab) {
    const found = (await chrome.tabs.query({})).find((t) => provider.match.test(t.url || "") && t.id !== waTabId);
    tab = found || null;
  }
  if (!tab) {
    const win = await chrome.windows.create({ url, focused: false, width: 520, height: 760, type: "normal" });
    tab = win.tabs[0];
  } else if (!(tab.url || "").startsWith(url) || url === provider.newChatUrl) {
    tab = await chrome.tabs.update(tab.id, { url });
  }
  aiTabs[providerKey] = tab.id;
  await sleep(1200);
  await waitForTab(tab.id);
  return tab.id;
}

const secs = (ms) => (ms == null ? "—" : `${(ms / 1000).toFixed(1)} s`);
// Só no Registro desta extensão (não vira evento do contato nem vai para o site).
function addLocalLog(state, phone, text) {
  state.log.push({ at: Date.now(), phone, text });
}

// Acompanha a resposta pelo service worker (abas em segundo plano têm timers lentos).
// A resposta termina com a linha ##meta; sem ela, espera mais (a IA pode pausar no meio do texto).
async function waitReply(tabId, before, timeoutMs = 180000) {
  const start = Date.now();
  const end = start + timeoutMs;
  let last = "", stable = 0, started = false, status = null, firstMs = null, sawStreaming = false, polls = 0, misses = 0;
  while (Date.now() < end) {
    await sleep(1000);
    polls++;
    status = await chrome.tabs.sendMessage(tabId, { type: "ai-status" }).catch(() => null);
    if (!status) { misses++; continue; }
    if (status.streaming) sawStreaming = true;
    if (!started) started = status.count > before.count || Boolean(status.last && status.last !== before.last);
    if (!started) continue;
    if (firstMs == null) firstMs = Date.now() - start;
    if (!status.streaming && status.last && status.last === last) stable++;
    else stable = 0;
    last = status.last;
    if (stable >= (/##meta/i.test(last) ? 2 : 10)) break;
  }
  return { last, status, started, stable, firstMs, totalMs: Date.now() - start, sawStreaming, polls, misses, hasMeta: /##meta/i.test(last) };
}

// Ajustes > Testar IA: confere a página da IA escolhida e, no teste completo, envia uma pergunta curta.
async function diagnoseAi(providerKey, full) {
  const key = providerKey in C.PROVIDERS ? providerKey : "chatgpt";
  const provider = C.PROVIDERS[key];
  const report = { provider: provider.label, version: chrome.runtime.getManifest().version, at: new Date().toISOString(), userAgent: navigator.userAgent, steps: [] };
  const step = async (name, fn) => {
    const t = Date.now();
    try {
      const result = await fn();
      report.steps.push({ name, ok: true, ms: Date.now() - t });
      return result;
    } catch (error) {
      report.steps.push({ name, ok: false, ms: Date.now() - t, error: error.message });
      throw error;
    }
  };
  try {
    const tabId = await step("abrir a aba da IA", () => openAiTab(key, provider.newChatUrl));
    report.page = await step("ler a página", () => chrome.tabs.sendMessage(tabId, { type: "ai-diagnose", paste: true }));
    if (full) {
      const before = await chrome.tabs.sendMessage(tabId, { type: "ai-status" });
      const submitted = await step("enviar a pergunta de teste", () => chrome.tabs.sendMessage(tabId, {
        type: "ai-submit", text: "Teste do Copiloto de Conversa. Responda exatamente com duas linhas: na primeira, a palavra OK; na segunda, ##meta",
      }));
      if (!submitted?.ok) throw new Error(submitted?.error || "Envio falhou.");
      const wait = await step("esperar a resposta", () => waitReply(tabId, before, 120000));
      report.reply = {
        started: wait.started, stable: wait.stable, firstMs: wait.firstMs, totalMs: wait.totalMs, sawStreaming: wait.sawStreaming,
        hasMeta: wait.hasMeta, polls: wait.polls, missedPolls: wait.misses, text: String(wait.last || "").slice(0, 300),
        parsed: wait.last ? C.parseAiReply(wait.last).bubbles : [], url: wait.status?.url || "",
        threadSaved: Boolean(wait.status?.url && provider.threadPattern.test(wait.status.url)),
      };
      // Resposta não lida: relê a página já com a resposta na tela, para achar o seletor certo.
      if (!wait.started) report.after = await chrome.tabs.sendMessage(tabId, { type: "ai-diagnose", paste: false }).catch((e) => ({ error: e.message }));
    }
    report.ok = true;
  } catch (error) {
    report.ok = false;
    report.error = error.message;
    // A IA não ficou pronta: lê a página assim mesmo, para mostrar o que foi (ou não) encontrado.
    const tabId = aiTabs[key];
    if (!report.page && tabId) {
      await chrome.scripting?.executeScript({ target: { tabId }, files: ["content/ai.js"] }).catch(() => {});
      report.page = await chrome.tabs.sendMessage(tabId, { type: "ai-diagnose", paste: false }).catch((e) => ({ error: e.message }));
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      report.tab = tab ? { url: tab.url, title: tab.title, status: tab.status } : null;
    }
  }
  await update((s) => addLocalLog(s, null, `Teste da IA (${provider.label}${full ? ", completo" : ""}): ${report.ok ? "concluído" : `falhou — ${report.error}`}.`));
  return report;
}

async function askAi(phone, purpose) {
  await waitWhileSending(phone);
  const { settings, contacts } = await load();
  const contact = contacts[phone];
  if (!contact) throw new Error("Contato não encontrado.");
  const providerKey = settings.provider in C.PROVIDERS ? settings.provider : "chatgpt";
  const provider = C.PROVIDERS[providerKey];
  const thread = contact.aiThreads?.[providerKey];
  const sentCount = thread ? contact.aiSent?.[providerKey] || 0 : 0;
  const messages = contact.messages || [];
  let prompt;
  if (purpose === "opening") {
    prompt = C.buildPrompt({ settings, contact, sinceIndex: sentCount, opening: true });
  } else if (thread && sentCount >= messages.length) {
    prompt = purpose === "followup" || C.lastMessage(contact)?.dir === "out"
      ? "O contato ainda não respondeu. Escreva um retorno curto e gentil, sem repetir a apresentação (comece com a linha ##inicio e termine com a linha ##meta)."
      : "Reescreva a última sugestão de outro jeito, mais natural (comece com a linha ##inicio e termine com a linha ##meta).";
  } else {
    prompt = C.buildPrompt({ settings, contact, sinceIndex: sentCount });
  }

  await chrome.storage.session.set({ busy: { phone, since: Date.now(), provider: provider.label } });
  try {
    const t0 = Date.now();
    const tabId = await openAiTab(providerKey, thread || provider.newChatUrl);
    const before = await chrome.tabs.sendMessage(tabId, { type: "ai-status" });
    const submitted = await chrome.tabs.sendMessage(tabId, { type: "ai-submit", text: prompt });
    if (!submitted?.ok) throw new Error(submitted?.error || "Não consegui enviar o texto para a IA.");
    const t1 = Date.now();
    const { last, status, started, stable, firstMs, totalMs } = await waitReply(tabId, before);
    if (!started || stable < 2) throw new Error("A IA demorou demais. Deixe a janela dela aberta e visível e tente de novo.");
    await update((s) => addLocalLog(s, phone, `Tempo da IA (${provider.label}): aba e envio ${secs(t1 - t0)} · início da resposta ${secs(firstMs)} · resposta completa ${secs(totalMs)}.`));

    const parsed = C.parseAiReply(last);
    if (!parsed.bubbles.length) throw new Error("A IA respondeu vazio.");
    const outcome = await update((state) => {
      const c = state.contacts[phone];
      if (!c) return null;
      c.aiThreads = { ...(c.aiThreads || {}) };
      if (status?.url && provider.threadPattern.test(status.url)) c.aiThreads[providerKey] = status.url;
      c.aiSent = { ...(c.aiSent || {}), [providerKey]: (c.messages || []).length };
      if (parsed.email) c.email = parsed.email;
      if (parsed.next) c.nextStep = parsed.next;
      if (parsed.status && !c.optOut && c.status !== "assinou") c.status = parsed.status;
      if (parsed.status === "nao_quer") { c.optOut = true; c.auto = false; }
      touch(c);
      if (parsed.status === "humano") addLog(state, phone, "A IA pediu sua decisão nesta conversa.", "handoff");
      else addLog(state, phone, `Sugestão da IA (${provider.label}): ${parsed.text.slice(0, 300)}`, "ai_suggestion");
      const check = C.canAutoSend({ settings: state.settings, contact: c, sentLog: state.sentLog });
      // Se a IA marcou "não quer", manda só a despedida, nada além.
      const goodbye = parsed.status === "nao_quer" && state.settings.autoSend && C.awaitingReply(c);
      const blocked = purpose === "reply" && !(check.ok || goodbye) ? check.reason : "";
      state.pending[phone] = { ...parsed, at: Date.now(), provider: provider.label, forMsg: C.lastMessage(c)?.id || null, blocked };
      const auto = purpose === "reply" && (check.ok || goodbye);
      if (auto) c.autoAnsweredFor = C.lastMessage(c)?.id || null;
      return { auto, reason: check.reason, incoming: C.lastMessage(c)?.text || "" };
    });
    if (outcome?.auto && purpose === "reply") await sendToWhatsApp(phone, parsed.bubbles, outcome.incoming, true);
    else if (outcome && !outcome.auto && purpose === "reply") await update((s) => addLog(s, phone, `Sugestão pronta, sem auto-envio: ${outcome.reason}.`));
  } finally {
    await chrome.storage.session.set({ busy: null });
  }
}

let queue = Promise.resolve();
const queued = new Set();
const rerun = new Set();
function enqueue(phone, purpose) {
  // Mensagem nova durante um pedido em andamento: pede de novo ao terminar, com o contexto completo.
  if (queued.has(phone)) { rerun.add(phone); return queue; }
  queued.add(phone);
  queue = queue
    .then(() => askAi(phone, purpose))
    .catch((error) => update((s) => addLog(s, phone, `Erro: ${error.message}`)))
    .finally(() => {
      queued.delete(phone);
      if (rerun.delete(phone)) enqueue(phone, "reply");
    });
  return queue;
}

// ---------- Mensagens ----------
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const tabId = sender.tab?.id;
  (async () => {
    switch (message.type) {
      case "wa-chat":
        await onChat(message, tabId);
        return { ok: true };
      case "wa-progress":
        if (message.state === "sent") {
          await update((s) => {
            // Limites contam respostas, não balões: um registro por resposta, no último balão.
            if (message.last) s.sentLog.push({ phone: message.phone, at: Date.now(), auto: !!message.auto, reply: true });
            if (message.last) addLog(s, message.phone, message.auto ? "Resposta enviada automaticamente." : "Mensagem enviada por você.", message.auto ? "auto_send" : "manual_send");
            // Mensagem de acompanhamento do teste de 15 dias: o site marca como enviada na próxima sincronização.
            const trialKey = message.last ? s.pending[message.phone]?.trialKey : null;
            const trialContact = s.contacts[message.phone];
            if (trialKey && trialContact) {
              trialContact.events = [...(trialContact.events || []), { kind: "trial_message", trial: trialKey, text: "Mensagem do teste enviada.", at: Date.now() }].slice(-50);
              touch(trialContact);
            }
            if (message.last) delete s.pending[message.phone];
          });
        }
        if (message.state === "error" || (message.state === "sent" && message.last)) sending.delete(message.phone);
        if (message.state === "error") await update((s) => {
          addLog(s, message.phone, `Envio interrompido: ${message.error}`);
          const c = s.contacts[message.phone];
          if (message.truncated && c) {
            c.auto = false;
            // O pedaço que saiu também é nosso: não pode ser lido como resposta do contato.
            c.sentTexts = C.rememberSent(c, [message.truncated]);
            addLog(s, message.phone, "Auto-envio pausado neste contato: o WhatsApp mostrou o texto cortado. Confira a conversa antes de religar.", "note");
          }
        });
        return { ok: true };
      case "ask":
        enqueue(message.phone, message.purpose || "manual");
        return { ok: true };
      case "send-pending": {
        const { pending, contacts } = await load();
        const p = pending[message.phone];
        if (!p) return { ok: false, error: "Nenhuma sugestão." };
        const bubbles = message.text ? C.parseAiReply(message.text).bubbles : p.bubbles;
        await sendToWhatsApp(message.phone, bubbles, C.lastMessage(contacts[message.phone])?.text || "", false);
        return { ok: true };
      }
      case "prepare-trial": {
        // Mensagem do teste de 15 dias pronta na aba Conversa, para revisar e enviar com o clique.
        const { trialMessages = [] } = await chrome.storage.local.get("trialMessages");
        const item = trialMessages.find((m) => m.phone === message.phone && m.key === message.key);
        if (!item) return { ok: false, error: "Mensagem do teste não encontrada. Sincronize de novo." };
        await update((s) => {
          s.pending[item.phone] = { ...C.parseAiReply(item.text), at: Date.now(), provider: `Teste de 15 dias · ${item.label}`, trialKey: item.key };
        });
        const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
        const target = waTabId ?? tabs[0]?.id;
        const url = `https://web.whatsapp.com/send?phone=${encodeURIComponent(item.phone)}`;
        await chrome.storage.session.set({ opening: { phone: item.phone, at: Date.now() } });
        if (target) await chrome.tabs.update(target, { url, active: true });
        else await chrome.tabs.create({ url });
        return { ok: true };
      }
      case "insert-pending": {
        if (!await getWaTab()) return { ok: false, error: "Abra o WhatsApp Web." };
        await chrome.tabs.sendMessage(waTabId, { type: "wa-insert", phone: message.phone, name: await chatName(message.phone), text: message.text });
        return { ok: true };
      }
      case "reset-ai": {
        const providerKey = message.provider in C.PROVIDERS ? message.provider : null;
        if (providerKey) {
          const { settings: saved = {} } = await chrome.storage.local.get("settings");
          await chrome.storage.local.set({ settings: { ...saved, provider: providerKey } });
        }
        const label = providerKey ? C.PROVIDERS[providerKey].label : "a IA";
        await update((s) => {
          const c = s.contacts[message.phone];
          if (!c) return;
          c.aiThreads = {};
          c.aiSent = {};
          // Do zero: a IA deixa de ver as mensagens anteriores deste contato.
          c.contextReset = { afterId: C.lastMessage(c)?.id || null, at: Date.now() };
          delete s.pending[message.phone];
          addLog(s, message.phone, `Nova conversa na IA (${label}), do zero: as mensagens anteriores deste contato não vão mais para a IA.`, "note");
        });
        return { ok: true, label };
      }
      case "diagnose-ai":
        return { ok: true, report: await diagnoseAi(message.provider, Boolean(message.full)) };
      case "sync-now":
        return await sync();
      case "backup-now":
        return await backup(true);
      case "cancel-send":
        if (await getWaTab()) await chrome.tabs.sendMessage(waTabId, { type: "wa-cancel" }).catch(() => {});
        return { ok: true };
      case "track-current":
        return await trackCurrent(message.number);
      case "open-chat": {
        const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
        const target = waTabId ?? tabs[0]?.id;
        const url = `https://web.whatsapp.com/send?phone=${encodeURIComponent(message.phone)}`;
        await chrome.storage.session.set({ opening: { phone: message.phone, at: Date.now() } });
        if (target) await chrome.tabs.update(target, { url, active: true });
        else await chrome.tabs.create({ url });
        return { ok: true };
      }
      default:
        return { ok: false, error: "Comando desconhecido." };
    }
  })().then(reply, (error) => reply({ ok: false, error: error.message }));
  return true;
});

// ---------- Sincronização com o site (painel do proprietário > Divulgação) ----------
let syncTimer = null;
function scheduleSync(delay = 15000) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync().catch(() => {}), delay);
}

let syncing = null;
function sync() {
  syncing ??= runSync().finally(() => { syncing = null; });
  return syncing;
}

async function runSync() {
  const { settings } = await load();
  const base = String(settings.siteUrl || "").replace(/\/+$/, "");
  if (!base || !settings.syncToken) return { ok: false, error: "Informe o endereço do site e o token em Ajustes." };
  const headers = { Authorization: `Bearer ${settings.syncToken}`, "Content-Type": "application/json" };
  const result = { ok: true, pushed: 0, added: 0, at: Date.now() };
  try {
    // 1) Envia o que mudou (até 50 contatos por vez).
    const { contacts } = await load();
    const dirty = Object.values(contacts)
      .filter((c) => (c.rev || 0) > (c.syncedRev || 0) && /^\d+$/.test(c.phone))
      .slice(0, 50);
    if (dirty.length) {
      const sentAt = Date.now();
      const body = dirty.map((c) => ({ ...c, messages: (c.messages || []).slice(-200), events: c.events || [] }));
      const res = await fetch(`${base}/api/outreach/sync`, { method: "POST", headers, body: JSON.stringify({ contacts: body }) });
      if (!res.ok) throw new Error(res.status === 401 ? "Token recusado pelo site." : `Site respondeu ${res.status}.`);
      const revs = Object.fromEntries(dirty.map((c) => [c.phone, c.rev || 0]));
      await update((state) => {
        for (const [phone, rev] of Object.entries(revs)) {
          const c = state.contacts[phone];
          if (!c) continue;
          c.syncedRev = Math.max(c.syncedRev || 0, rev);
          c.events = (c.events || []).filter((e) => e.at > sentAt);
        }
      });
      result.pushed = dirty.length;
    }
    // 2) Traz o catálogo e a fila definidos no painel do proprietário.
    const res = await fetch(`${base}/api/outreach/sync`, { headers });
    if (!res.ok) throw new Error(res.status === 401 ? "Token recusado pelo site." : `Site respondeu ${res.status}.`);
    const { catalog, trialMessages = [] } = await res.json();
    await chrome.storage.local.set({ trialMessages: Array.isArray(trialMessages) ? trialMessages.slice(0, 200) : [] });
    await update((state) => {
      const merged = C.mergeCatalog(state.contacts, catalog);
      state.contacts = merged.contacts;
      result.added = merged.added;
    });
  } catch (error) {
    Object.assign(result, { ok: false, error: error.message });
  }
  await chrome.storage.local.set({ syncStatus: result });
  return result;
}

// Backup diário automático: um CSV por dia em Downloads/MenteAfiada (o do mesmo dia é substituído).
async function backup(force = false) {
  const { settings, contacts } = await load();
  const { lastBackup } = await chrome.storage.local.get("lastBackup");
  const day = C.localDay();
  if (!force && (!settings.dailyBackup || lastBackup?.day === day)) return lastBackup || null;
  const count = Object.keys(contacts).length;
  const result = { day, at: Date.now(), count, ok: true };
  try {
    if (!count) throw new Error("Nenhum contato para salvar.");
    const csv = "﻿" + C.backupCsv(contacts);
    await chrome.downloads.download({
      url: `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`,
      filename: `MenteAfiada/contatos-${day}.csv`,
      conflictAction: "overwrite",
      saveAs: false,
    });
  } catch (error) {
    Object.assign(result, { ok: false, error: error.message });
  }
  await chrome.storage.local.set({ lastBackup: result });
  return result;
}

chrome.alarms?.create("outreach-sync", { periodInMinutes: 2 });
chrome.alarms?.create("daily-backup", { delayInMinutes: 1, periodInMinutes: 60 });
chrome.alarms?.onAlarm.addListener((alarm) => {
  if (alarm.name === "outreach-sync") sync().catch(() => {});
  if (alarm.name === "daily-backup") backup().catch(() => {});
});
