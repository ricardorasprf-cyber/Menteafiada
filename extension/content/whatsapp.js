// Content script do WhatsApp Web: lê a conversa aberta, insere e envia mensagens.
(() => {
  if (globalThis.__maWaLoaded) return;
  globalThis.__maWaLoaded = true;
  const C = globalThis.MACore;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let cancelled = false;
  let lastSignature = "";

  // true = balão à direita (enviada), false = à esquerda (recebida), null = não dá para saber pelo desenho.
  function sideOf(row) {
    const pane = document.querySelector("#main")?.getBoundingClientRect();
    const text = row.querySelector("[data-pre-plain-text], .copyable-text");
    const box = text?.getBoundingClientRect();
    if (!pane?.width || !box?.width) return null;
    const center = box.left + box.width / 2 - pane.left;
    if (center > pane.width * 0.56) return true;
    if (center < pane.width * 0.44) return false;
    return null;
  }

  // Direção quando o identificador não diz: classe do balão, remetente no horário ou ícone de entregue/lido (só nas enviadas).
  function directionOf(row, chatName) {
    if (row.closest(".message-out") || row.querySelector(".message-out")) return true;
    if (row.closest(".message-in") || row.querySelector(".message-in")) return false;
    // Lado da tela: enviadas ficam à direita, recebidas à esquerda (vale mesmo sem as classes conhecidas).
    const side = sideOf(row);
    if (side !== null) return side;
    const pre = row.querySelector("[data-pre-plain-text]")?.getAttribute("data-pre-plain-text") || "";
    const sender = pre.replace(/^\[[^\]]*\]\s*/, "").replace(/:\s*$/, "").trim();
    if (sender && chatName && sender === chatName) return false;
    const status = row.querySelector("span[data-icon^='msg-'], span[data-icon*='check'], span[data-icon='msg-time'], [aria-label='Lida'], [aria-label='Entregue'], [aria-label='Enviada'], [aria-label=' Lida '], [aria-label='Read'], [aria-label='Delivered'], [aria-label='Sent']");
    return !!status;
  }

  function readChat() {
    const main = document.querySelector("#main");
    if (!main) return null;
    const header = main.querySelector("header");
    const name = (header?.querySelector("span[dir='auto'][title]")?.getAttribute("title") || header?.querySelector("span[dir='auto']")?.innerText || "").trim();
    const messages = [];
    let jid = "", phone = "";
    const rows = [...main.querySelectorAll("[data-id]")];
    const textOf = (row) => {
      const copy = row.querySelector(".copyable-text");
      const direct = (row.querySelector("span.selectable-text")?.innerText || copy?.innerText || "").trim();
      // Sem as classes conhecidas: texto visível do balão, sem o horário no fim.
      const text = direct || (row.innerText || "").trim().replace(/\s*\d{1,2}:\d{2}(\s*[AaPp]\.?[Mm]\.?)?\s*$/, "").trim();
      return { text, at: (copy?.getAttribute("data-pre-plain-text") || "").match(/\[([^\]]+)\]/)?.[1] || null };
    };
    for (const row of rows) {
      // Formato conhecido primeiro; senão, leitura tolerante (direção pelo prefixo, classe do balão, remetente ou ícone).
      let info = C.parseMessageId(row.getAttribute("data-id"));
      if (!info) {
        if (rows.some((other) => other !== row && row.contains(other))) continue;
        // Só balões de mensagem (têm o horário/remetente ou o texto copiável).
        if (!row.querySelector("[data-pre-plain-text], .copyable-text")) continue;
        info = C.parseMessageIdLoose(row.getAttribute("data-id"), directionOf(row, name));
      }
      if (!info) continue;
      jid ||= info.jid;
      phone ||= info.phone;
      const { text, at } = textOf(row);
      if (C.isSystemNotice(text)) continue;
      messages.push({ id: info.key, dir: info.fromMe ? "out" : "in", text, at });
    }
    if (!phone) phone = C.normalizePhone(name) || (jid ? `lid:${jid}` : name ? `name:${name}` : "");
    return { phone, name: name && !C.normalizePhone(name) ? name : "", messages };
  }

  function report() {
    const chat = readChat();
    const signature = chat ? `${chat.phone}|${chat.messages.length}|${chat.messages.at(-1)?.id || ""}` : "none";
    if (signature === lastSignature) return;
    lastSignature = signature;
    chrome.runtime.sendMessage({ type: "wa-chat", ...(chat || { phone: "", name: "", messages: [] }) }).catch(() => {});
  }

  let timer = null;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(report, 700);
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(report, 4000);

  const composer = () =>
    document.querySelector("#main footer div[contenteditable='true'][role='textbox']") ||
    document.querySelector("#main footer div[contenteditable='true']") ||
    document.querySelector("#main div[contenteditable='true'][data-tab='10']") ||
    [...document.querySelectorAll("#main div[contenteditable='true'][role='textbox']")].at(-1) ||
    null;

  function sendButton() {
    const footer = document.querySelector("#main footer");
    if (!footer) return null;
    const direct = footer.querySelector("button[aria-label='Enviar'], button[aria-label='Send'], [data-testid='send'], [data-testid='compose-btn-send']");
    if (direct) return direct.closest("button") || direct;
    const icon = footer.querySelector("span[data-icon='send'], span[data-icon='wds-ic-send-filled']");
    return icon?.closest("button") || icon?.parentElement || null;
  }

  function pressKey(target, key, shift = false) {
    for (const type of ["keydown", "keypress", "keyup"]) {
      target.dispatchEvent(new KeyboardEvent(type, { key, code: key, keyCode: key === "Enter" ? 13 : 0, which: key === "Enter" ? 13 : 0, shiftKey: shift, bubbles: true, cancelable: true }));
    }
  }

  // O campo do WhatsApp (editor Lexical) aceita colagem; se não aceitar, digita linha a linha.
  async function typeText(text) {
    const box = composer();
    if (!box) throw new Error("Campo de mensagem do WhatsApp não encontrado.");
    box.focus();
    const data = new DataTransfer();
    data.setData("text/plain", String(text));
    box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    // O editor aplica a colagem um instante depois: espera antes de digitar, para não escrever duas vezes.
    for (let i = 0; i < 8 && !composerText(); i++) await sleep(150);
    if (!composerText()) {
      const lines = String(text).split("\n");
      for (const [i, line] of lines.entries()) {
        // Quebra de linha pelo editor, nunca por Enter simulado (o WhatsApp pode enviar o balão pela metade).
        if (i > 0) document.execCommand("insertLineBreak");
        if (line) document.execCommand("insertText", false, line);
        await sleep(60);
      }
      await sleep(200);
    }
    if (!composerText()) throw new Error("Não consegui escrever no campo do WhatsApp.");
    return composer() || box;
  }

  // Mesma conversa: número igual, ou (sem número visível) mesmo nome no cabeçalho.
  function sameChat(phone, name) {
    const chat = readChat();
    if (!chat) return false;
    if (chat.phone === phone) return true;
    return !!name && chat.name === name && !/^\d+$/.test(chat.phone);
  }
  const composerText = () => (composer()?.innerText || "").trim();

  async function sendBubbles({ phone, name, bubbles, delays, auto }) {
    cancelled = false;
    for (const [index, bubble] of bubbles.entries()) {
      if (!sameChat(phone, name)) throw new Error("Outra conversa foi aberta.");
      if (index === 0 && composerText()) throw new Error("Há texto digitado no campo; não sobrescrevi.");
      const wait = delays[index] || 4000;
      // Pausa de leitura antes de digitar; o texto entra no campo e o contato vê "digitando…".
      const readPause = Math.round(wait * 0.35);
      chrome.runtime.sendMessage({ type: "wa-progress", phone, state: "waiting", index, total: bubbles.length, until: Date.now() + wait, auto }).catch(() => {});
      await sleep(readPause);
      if (cancelled) throw new Error("Cancelado.");
      const box = await typeText(bubble);
      await sleep(wait - readPause);
      if (cancelled) {
        box.focus();
        document.execCommand("selectAll");
        document.execCommand("delete");
        throw new Error("Cancelado.");
      }
      if (!sameChat(phone, name)) throw new Error("Outra conversa foi aberta.");
      const button = sendButton();
      if (button) button.click();
      else pressKey(box, "Enter");
      await sleep(900);
      if (composerText()) {
        pressKey(composer() || box, "Enter");
        await sleep(900);
      }
      if (composerText()) throw new Error("O WhatsApp não enviou: o texto ficou no campo. Envie com Enter.");
      // Confere o que apareceu na conversa: texto cortado interrompe os próximos balões.
      await sleep(700);
      const shown = readChat()?.messages.at(-1)?.text || "";
      if (C.looksTruncated(shown, bubble)) {
        const error = new Error(`O WhatsApp enviou o texto cortado ("${shown.slice(0, 40)}"). Parei os próximos balões.`);
        error.truncated = shown;
        throw error;
      }
      chrome.runtime.sendMessage({ type: "wa-progress", phone, state: "sent", index, last: index === bubbles.length - 1, auto }).catch(() => {});
      await sleep(400 + Math.random() * 900);
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type === "wa-send") {
      sendBubbles(message).catch((error) => {
        chrome.runtime.sendMessage({ type: "wa-progress", phone: message.phone, state: "error", error: error.message, truncated: error.truncated || "" }).catch(() => {});
      });
      reply({ ok: true });
    } else if (message.type === "wa-insert") {
      if (message.phone && !sameChat(message.phone, message.name)) reply({ ok: false, error: "Abra a conversa deste contato." });
      else typeText(message.text).then(() => reply({ ok: true }), (e) => reply({ ok: false, error: e.message }));
      return true;
    } else if (message.type === "wa-read") {
      reply(readChat());
    } else if (message.type === "wa-cancel") {
      cancelled = true;
      reply({ ok: true });
    } else if (message.type === "wa-read") {
      reply(readChat());
    }
    return false;
  });

  report();
})();
