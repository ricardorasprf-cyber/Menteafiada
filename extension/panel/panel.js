// Painel lateral: conversa atual, próximos contatos, catálogo, registro e ajustes.
const C = globalThis.MACore;
const $ = (id) => document.getElementById(id);
const statusLabel = Object.fromEntries(C.STATUSES.map((s) => [s.key, s.label]));
let state = { settings: C.DEFAULT_SETTINGS, contacts: {}, pending: {}, log: [], current: null, busy: null };
let editingSuggestionFor = null;

const send = (message) => chrome.runtime.sendMessage(message).catch((error) => ({ ok: false, error: error.message }));
const fmtPhone = (p) => (p.startsWith("lid:") ? "número oculto" : p.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "+55 ($1) $2-$3"));
const when = (ts) => (ts ? new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const child of children.flat()) if (child != null) node.append(child.nodeType ? child : String(child));
  return node;
}

async function loadState() {
  const local = await chrome.storage.local.get(["settings", "contacts", "pending", "log", "syncStatus", "lastBackup", "trialMessages"]);
  const session = await chrome.storage.session.get(["current", "busy"]);
  const saved = local.settings || {};
  state = {
    settings: C.resolveSettings(saved),
    contacts: local.contacts || {},
    pending: local.pending || {},
    log: local.log || [],
    current: session.current || null,
    busy: session.busy || null,
    syncStatus: local.syncStatus || null,
    lastBackup: local.lastBackup || null,
    trialMessages: local.trialMessages || [],
  };
  render();
}

async function saveContact(phone, patch) {
  const { contacts = {} } = await chrome.storage.local.get("contacts");
  if (!contacts[phone]) return;
  contacts[phone] = { ...contacts[phone], ...patch, rev: (contacts[phone].rev || 0) + 1 };
  await chrome.storage.local.set({ contacts });
}

async function saveSettings(patch) {
  const settings = { ...state.settings, ...patch };
  await chrome.storage.local.set({ settings });
}

// ---------- Conversa ----------
function renderChat() {
  const phone = state.current?.phone;
  const contact = phone && C.isTracked(state.contacts[phone]) ? state.contacts[phone] : null;
  $("noChat").hidden = !!state.current;
  $("untracked").hidden = !state.current || !!contact;
  $("chat").hidden = !contact;
  if (!contact) {
    if (state.current) {
      const hidden = /^\d+$/.test(phone);
      $("uName").textContent = state.current.name || (hidden ? fmtPhone(phone) : "Conversa aberta");
      $("trackNumber").hidden = hidden;
      $("trackNumberLabel").hidden = hidden;
    }
    return;
  }
  $("cName").textContent = contact.name || contact.org || "Contato";
  $("cPhone").textContent = [fmtPhone(phone), contact.org].filter(Boolean).join(" · ");
  $("cStatus").value = contact.status || "conversando";
  $("cAuto").checked = contact.auto !== false && !contact.optOut;
  $("cAuto").disabled = !!contact.optOut;
  $("cMeta").textContent = [contact.email && `✉ ${contact.email}`, contact.nextStep && `→ ${contact.nextStep}`].filter(Boolean).join("  ");
  if (document.activeElement !== $("cNotes")) $("cNotes").value = contact.notes || "";

  const alert = contact.optOut ? "Pediu para não receber mensagens. Não envie mais nada."
    : contact.status === "humano" ? "A IA pediu sua decisão nesta conversa. O auto-envio fica parado até você mudar a situação." : "";
  $("alert").hidden = !alert;
  $("alert").textContent = alert;

  const pending = state.pending[phone];
  if (editingSuggestionFor !== phone || !$("suggestion").value) $("suggestion").value = pending?.text || "";
  $("sProvider").textContent = pending ? `· ${pending.provider} · ${when(pending.at)}${pending.blocked ? ` · não enviada sozinha: ${pending.blocked}` : ""}` : "";
  const busy = state.busy?.phone === phone;
  // Sem mensagens para a IA (conversa nova ou reiniciada com "Nova conversa na IA"): Abertura.
  const fresh = !C.contextMessages(contact).length;
  $("ask").disabled = busy || !!contact.optOut || fresh;
  $("ask").textContent = busy ? "Pensando…" : "Pedir resposta";
  // Contato escreveu por último: o caminho é responder (com auto-envio, a resposta sai sozinha); retomar só quando a vez é dele.
  const theirTurn = C.awaitingReply(contact);
  $("opening").hidden = theirTurn && !fresh;
  $("opening").disabled = busy || !!contact.optOut;
  $("opening").textContent = busy ? "Pensando…" : fresh ? "💬 Abertura" : "💬 Retomar conversa";
  $("openingHint").hidden = !fresh || !!pending || busy;
  if (document.activeElement !== $("cProvider")) $("cProvider").value = state.settings.provider;
  $("resetAi").disabled = busy;
  $("insert").disabled = !$("suggestion").value.trim();
  $("send").disabled = !$("suggestion").value.trim() || !!contact.optOut;

  const history = $("history");
  history.replaceChildren(...(contact.messages || []).slice(-15).map((m) => el("li", { class: m.dir }, m.text)));
}

// ---------- Próximos ----------
function renderNext() {
  $("newLimit").textContent = state.settings.limits.newPerDay;
  const items = C.suggestNextContacts(state.contacts, state.settings);
  const list = $("nextList");
  // Mensagens do teste de 15 dias que já estão na hora (somem depois de enviadas).
  const trialItems = (state.trialMessages || []).filter((m) => {
    const c = state.contacts[m.phone];
    return c && !(c.events || []).some((e) => e.kind === "trial_message" && e.trial === m.key);
  });
  const trialNodes = trialItems.map((m) => {
    const c = state.contacts[m.phone];
    return el("li", { class: "trial" },
      el("div", { class: "head" }, el("strong", {}, c.org || c.name || fmtPhone(c.phone)), el("span", { class: "badge p0" }, `Teste de 15 dias · ${m.label}`)),
      el("div", { class: "muted" }, m.text),
      el("div", { class: "actions" },
        el("button", { onclick: () => prepareTrial(m) }, "Preparar mensagem")),
    );
  });
  if (!items.length && trialNodes.length) {
    list.replaceChildren(...trialNodes);
    return;
  }
  if (!items.length) {
    list.replaceChildren(el("li", { class: "muted" }, "Nada pendente. Importe prospects na aba Contatos."));
    return;
  }
  list.replaceChildren(...trialNodes, ...items.map((item) => {
    const c = state.contacts[item.phone];
    return el("li", {},
      el("div", { class: "head" }, el("strong", {}, c.org || c.name || fmtPhone(c.phone)), el("span", { class: `badge p${item.priority}` }, item.reason)),
      el("div", { class: "muted" }, [c.name && c.org ? c.name : "", c.segment, c.city && `${c.city}${c.uf ? "/" + c.uf : ""}`, fmtPhone(c.phone)].filter(Boolean).join(" · ")),
      c.nextStep ? el("div", { class: "muted" }, `→ ${c.nextStep}`) : null,
      el("div", { class: "actions" },
        el("button", { onclick: () => send({ type: "open-chat", phone: c.phone }) }, "Abrir no WhatsApp"),
        item.priority === 3 ? el("button", { onclick: () => markSkip(c.phone) }, "Pular") : null),
    );
  }));
}

async function prepareTrial(message) {
  const r = await send({ type: "prepare-trial", phone: message.phone, key: message.key });
  if (!r?.ok) return alertMsg(r?.error);
  document.querySelector(".tabs button[data-tab='chat']")?.click();
}

async function markSkip(phone) {
  await saveContact(phone, { score: (state.contacts[phone]?.score || 0) - 10 });
}

// ---------- Contatos ----------
function renderContacts() {
  const q = $("filter").value.trim().toLowerCase();
  const sf = $("statusFilter").value;
  const all = Object.values(state.contacts);
  const counts = Object.fromEntries(C.STATUS_KEYS.map((k) => [k, 0]));
  all.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
  $("funnel").replaceChildren(...C.STATUSES.filter((s) => counts[s.key]).map((s) => el("span", { class: "badge" }, `${s.label}: ${counts[s.key]}`)));
  const shown = all
    .filter((c) => !sf || c.status === sf)
    .filter((c) => !q || [c.name, c.org, c.phone, c.city, c.email].some((v) => String(v || "").toLowerCase().includes(q)))
    .sort((a, b) => (b.lastIncomingAt || b.firstContactAt || b.createdAt || 0) - (a.lastIncomingAt || a.firstContactAt || a.createdAt || 0))
    .slice(0, 200);
  $("contactList").replaceChildren(...shown.map((c) => el("li", {},
    el("div", { class: "head" }, el("strong", {}, c.org || c.name || fmtPhone(c.phone)), el("span", { class: "badge" }, statusLabel[c.status] || c.status)),
    el("div", { class: "muted" }, [c.name && c.org ? c.name : "", fmtPhone(c.phone), c.email, `${c.messages?.length || 0} msg`].filter(Boolean).join(" · ")),
    el("div", { class: "actions" }, el("button", { onclick: () => send({ type: "open-chat", phone: c.phone }) }, "Abrir")),
  )));
}

function renderLog() {
  $("logList").replaceChildren(...state.log.slice(-100).reverse().map((e) => {
    const c = state.contacts[e.phone];
    return el("li", {}, el("div", { class: "muted" }, `${when(e.at)} · ${c?.org || c?.name || fmtPhone(e.phone || "")}`), e.text);
  }));
}

function renderSyncInfo() {
  const st = state.syncStatus;
  $("syncInfo").textContent = !st ? "Ainda não sincronizado."
    : st.ok ? `Sincronizado em ${when(st.at)}: ${st.pushed} enviados, ${st.added} prospects novos do site.`
      : `Falha em ${when(st.at)}: ${st.error}`;
}

function renderBackupInfo() {
  const b = state.lastBackup;
  $("backupInfo").textContent = !b ? "Nenhum backup ainda."
    : b.ok ? `Último backup em ${when(b.at)}: ${b.count} contatos (contatos-${b.day}.csv).`
      : `Backup falhou em ${when(b.at)}: ${b.error}`;
}

function renderSettings() {
  renderSyncInfo();
  renderBackupInfo();
  const s = state.settings;
  if (document.activeElement?.closest?.("#tab-settings")) return;
  $("siteUrl").value = s.siteUrl || "";
  $("syncToken").value = s.syncToken || "";
  $("dailyBackup").checked = s.dailyBackup !== false;
  $("autoSuggest").checked = s.autoSuggest !== false;
  $("provider").value = s.provider;
  $("attendant").value = s.attendant;
  $("perContactPerHour").value = s.limits.perContactPerHour;
  $("perDay").value = s.limits.perDay;
  $("newPerDay").value = s.limits.newPerDay;
  $("hourStart").value = s.hours.start;
  $("hourEnd").value = s.hours.end;
  $("script").value = s.script;
  $("selectors").value = Object.keys(s.selectors || {}).length ? JSON.stringify(s.selectors, null, 2) : "";
}

function render() {
  $("autoSend").checked = !!state.settings.autoSend;
  $("busy").hidden = !state.busy;
  if (state.busy) {
    const c = state.contacts[state.busy.phone];
    $("busy").textContent = `${state.busy.provider} escrevendo para ${c?.name || c?.org || fmtPhone(state.busy.phone)}…`;
  }
  renderChat();
  renderNext();
  renderContacts();
  renderLog();
  renderSettings();
}

// ---------- Eventos ----------
function init() {
  for (const s of C.STATUSES) {
    $("cStatus").append(el("option", { value: s.key }, s.label));
    $("statusFilter").append(el("option", { value: s.key }, s.label));
  }
  for (const [key, p] of Object.entries(C.PROVIDERS)) {
    $("provider").append(el("option", { value: key }, p.label));
    $("cProvider").append(el("option", { value: key }, p.label));
  }

  document.querySelectorAll(".tabs button").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b === button)));
    document.querySelectorAll(".tab").forEach((t) => { t.hidden = t.id !== `tab-${button.dataset.tab}`; });
  }));

  $("autoSend").addEventListener("change", (e) => saveSettings({ autoSend: e.target.checked }));
  $("cStatus").addEventListener("change", (e) => {
    const status = e.target.value;
    saveContact(state.current.phone, { status, ...(status === "nao_quer" ? { optOut: true, auto: false } : {}) });
  });
  $("trackBtn").addEventListener("click", async () => {
    const r = await send({ type: "track-current", number: $("trackNumber").value });
    if (!r?.ok) alertMsg(r?.error || "Não foi possível adicionar o contato.");
    else $("trackNumber").value = "";
  });
  $("cAuto").addEventListener("change", (e) => saveContact(state.current.phone, { auto: e.target.checked }));
  $("cNotes").addEventListener("change", (e) => saveContact(state.current.phone, { notes: e.target.value }));
  $("suggestion").addEventListener("input", () => {
    editingSuggestionFor = state.current?.phone;
    $("insert").disabled = $("send").disabled = !$("suggestion").value.trim();
  });
  $("opening").addEventListener("click", () => {
    editingSuggestionFor = null;
    send({ type: "ask", phone: state.current.phone, purpose: "opening" });
  });
  $("ask").addEventListener("click", () => {
    editingSuggestionFor = null;
    const c = state.contacts[state.current.phone];
    send({ type: "ask", phone: state.current.phone, purpose: C.awaitingReply(c) ? "reply" : "manual" });
  });
  $("insert").addEventListener("click", async () => {
    const r = await send({ type: "insert-pending", phone: state.current.phone, text: $("suggestion").value });
    if (!r?.ok) alertMsg(r?.error);
  });
  $("send").addEventListener("click", async () => {
    const phone = state.current.phone;
    if (!state.pending[phone]) {
      const { pending = {} } = await chrome.storage.local.get("pending");
      pending[phone] = { ...C.parseAiReply($("suggestion").value), at: Date.now(), provider: "Você" };
      await chrome.storage.local.set({ pending });
    }
    const r = await send({ type: "send-pending", phone, text: $("suggestion").value });
    if (!r?.ok) alertMsg(r?.error);
    editingSuggestionFor = null;
  });
  $("cancel").addEventListener("click", () => send({ type: "cancel-send" }));
  // Uma só escolha de IA: os seletores da aba Conversa e da aba Ajustes gravam na hora e ficam iguais.
  const chooseProvider = async (key) => {
    if (!(key in C.PROVIDERS) || key === state.settings.provider) return;
    $("provider").value = $("cProvider").value = key;
    state.settings = { ...state.settings, provider: key };
    await saveSettings({ provider: key });
    alertMsg(`IA trocada para ${C.PROVIDERS[key].label}. Os próximos pedidos vão para ela.`);
  };
  $("cProvider").addEventListener("change", (e) => chooseProvider(e.target.value));
  $("provider").addEventListener("change", (e) => chooseProvider(e.target.value));

  $("resetAi").addEventListener("click", async () => {
    editingSuggestionFor = null;
    $("suggestion").value = "";
    const r = await send({ type: "reset-ai", phone: state.current.phone, provider: $("cProvider").value });
    alertMsg(r?.ok ? `Pronto: conversa nova no ${r.label}, do zero. Use Abertura para a IA escrever a primeira mensagem.` : r?.error || "Não foi possível reiniciar.");
  });

  $("filter").addEventListener("input", renderContacts);
  $("statusFilter").addEventListener("change", renderContacts);
  $("exportCsv").addEventListener("click", () => {
    const blob = new Blob(["﻿" + C.toCsv(state.contacts)], { type: "text/csv;charset=utf-8" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `contatos-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  // Diagnóstico da IA: resumo em linguagem simples + relatório técnico para copiar e enviar.
  const runDiag = async (full) => {
    const label = C.PROVIDERS[$("provider").value]?.label || "IA";
    $("diagSummary").textContent = full ? `Testando ${label} com uma pergunta curta… (até 2 min)` : `Testando ${label}…`;
    $("diagAi").disabled = $("diagAiFull").disabled = true;
    // Esconde o relatório anterior, para não copiar um resultado antigo enquanto o teste roda.
    $("diagReport").textContent = "";
    $("diagDetails").hidden = $("diagCopy").hidden = true;
    const r = await send({ type: "diagnose-ai", provider: $("provider").value, full });
    $("diagAi").disabled = $("diagAiFull").disabled = false;
    const report = r?.report;
    if (!report) { $("diagSummary").textContent = r?.error || "O teste não respondeu."; return; }
    const when = new Date(report.at).toLocaleTimeString("pt-BR");
    $("diagSummary").textContent = `${full ? "Teste completo" : "Teste"} das ${when}: ${C.diagnosisSummary(report).join(" · ")}`;
    $("diagReport").textContent = JSON.stringify(report, null, 2);
    $("diagDetails").hidden = $("diagCopy").hidden = false;
  };
  $("diagAi").addEventListener("click", () => runDiag(false));
  $("diagAiFull").addEventListener("click", () => runDiag(true));
  $("diagCopy").addEventListener("click", async () => {
    const copied = await navigator.clipboard.writeText($("diagReport").textContent).then(() => true, () => false);
    $("diagSummary").textContent = copied
      ? "Relatório copiado. Cole na conversa com o suporte."
      : "Não consegui copiar. Abra \"Relatório técnico\", selecione o texto e copie com Ctrl+C.";
  });

  $("syncNow").addEventListener("click", async () => {
    $("syncInfo").textContent = "Sincronizando…";
    const r = await send({ type: "sync-now" });
    if (!r?.ok) alertMsg(r?.error || "Falha na sincronização.");
  });

  $("backupNow").addEventListener("click", async () => {
    $("backupInfo").textContent = "Salvando…";
    const r = await send({ type: "backup-now" });
    if (!r?.ok) alertMsg(r?.error || "Falha no backup.");
  });
  $("autoSuggest").addEventListener("change", () => saveSettings({ autoSuggest: $("autoSuggest").checked }));
  $("dailyBackup").addEventListener("change", () => saveSettings({ dailyBackup: $("dailyBackup").checked }));

  $("resetScript").addEventListener("click", () => { $("script").value = C.DEFAULT_SCRIPT; });
  $("saveSettings").addEventListener("click", async () => {
    let selectors = {};
    try {
      selectors = $("selectors").value.trim() ? JSON.parse($("selectors").value) : {};
    } catch {
      $("saved").textContent = "Seletores: JSON inválido.";
      return;
    }
    const num = (id, fallback) => Number($(id).value) || fallback;
    await saveSettings({
      siteUrl: $("siteUrl").value.trim().replace(/\/+$/, ""),
      syncToken: $("syncToken").value.trim(),
      attendant: $("attendant").value.trim() || "a equipe",
      script: $("script").value.trim() || C.DEFAULT_SCRIPT,
      limits: { ...state.settings.limits, perContactPerHour: num("perContactPerHour", 6), perDay: num("perDay", 60), newPerDay: Number($("newPerDay").value) || 0 },
      hours: { start: Number($("hourStart").value) || 0, end: num("hourEnd", 20) },
      selectors,
    });
    $("saved").textContent = "Ajustes salvos.";
    setTimeout(() => { $("saved").textContent = ""; }, 2500);
  });

  chrome.storage.onChanged.addListener(() => loadState());
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type !== "wa-progress" || message.phone !== state.current?.phone) return;
    const box = $("sending");
    if (message.state === "waiting") {
      box.hidden = false;
      const tick = () => {
        const left = Math.max(0, Math.round((message.until - Date.now()) / 1000));
        $("sendingText").textContent = `${message.auto ? "Auto-envio" : "Enviando"} balão ${message.index + 1}/${message.total} em ${left}s…`;
        if (left > 0 && !box.hidden) setTimeout(tick, 500);
      };
      tick();
    } else if (message.state === "sent" && message.last) box.hidden = true;
    else if (message.state === "error") {
      box.hidden = true;
      alertMsg(message.error);
    }
  });
  loadState();
}

let toastTimer;
function alertMsg(text) {
  if (!text) return;
  $("toast").hidden = false;
  $("toast").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 7000);
}

init();
