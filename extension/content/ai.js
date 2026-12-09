// Content script do ChatGPT, Gemini e Claude: cola o texto, envia e expõe o estado da resposta.
// Os seletores podem ser corrigidos em Ajustes > Seletores, sem mexer no código, quando o site mudar.
(() => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const host = location.hostname;
  const provider = host.includes("chatgpt") ? "chatgpt" : host.includes("gemini") ? "gemini" : host.includes("claude") ? "claude" : "";
  if (!provider || globalThis.__maAiLoaded) return;
  globalThis.__maAiLoaded = true;

  const DEFAULTS = {
    chatgpt: {
      input: ["#prompt-textarea", "div[contenteditable='true'][id='prompt-textarea']", "div.ProseMirror[contenteditable='true']", "div[contenteditable='true'][role='textbox']", "form textarea"],
      send: ["button[data-testid='send-button']", "#composer-submit-button", "button[aria-label*='Enviar']", "button[aria-label*='Send']"],
      stop: ["button[data-testid='stop-button']", "button[aria-label*='Parar']", "button[aria-label*='Stop']"],
      reply: ["[data-message-author-role='assistant']", "article[data-turn='assistant'] .markdown", "[data-turn='assistant'] .markdown", "article[data-turn='assistant']", "[data-turn='assistant']"],
    },
    gemini: {
      input: ["div.ql-editor[contenteditable='true']", "rich-textarea div[contenteditable='true']", "div[contenteditable='true'][role='textbox']"],
      send: ["button[aria-label='Enviar mensagem']", "button[aria-label='Send message']", "button.send-button", "button[aria-label*='Enviar']", "button[aria-label*='Send']"],
      stop: ["button[aria-label='Parar resposta']", "button[aria-label='Stop response']", "button[aria-label*='Parar']", "button[aria-label*='Stop']", "button.stop"],
      reply: ["model-response message-content", "model-response .markdown", "message-content"],
    },
    claude: {
      input: ["div[contenteditable='true'].ProseMirror", "div[contenteditable='true'][role='textbox']", "fieldset div[contenteditable='true']"],
      send: ["button[aria-label='Send message']", "button[aria-label='Enviar mensagem']", "button[aria-label*='Send']", "button[aria-label*='Enviar']"],
      stop: ["button[aria-label='Stop response']", "button[aria-label*='Parar']", "button[aria-label*='Stop']"],
      reply: ["div[data-is-streaming] .font-claude-response", ".font-claude-response", ".font-claude-message", "[data-testid='assistant-message']"],
    },
  };

  let selectors = DEFAULTS[provider];
  chrome.storage.local.get("settings").then(({ settings }) => {
    const custom = settings?.selectors?.[provider];
    if (custom) selectors = { ...selectors, ...Object.fromEntries(Object.entries(custom).filter(([, v]) => Array.isArray(v) && v.length)) };
  });

  const first = (list) => {
    for (const selector of list) {
      const el = document.querySelector(selector);
      if (el) return el;
    }
    return null;
  };
  const all = (list) => {
    for (const selector of list) {
      const found = document.querySelectorAll(selector);
      if (found.length) return [...found];
    }
    return [];
  };
  const visible = (el) => !!el && el.getClientRects().length > 0;
  const usable = (el) => visible(el) && !el.disabled && el.getAttribute("aria-disabled") !== "true" && !/menuitem|option/.test(el.getAttribute("role") || "");
  // Primeiro botão visível e ativo entre os seletores (ex.: no Gemini, "Enviar arquivos" também casa com "Enviar").
  const firstUsable = (list) => {
    for (const selector of list) {
      const el = [...document.querySelectorAll(selector)].find(usable);
      if (el) return el;
    }
    return null;
  };

  // Texto da resposta: tira avisos só para leitores de tela ("O Claude respondeu:") e botões/resumos
  // expansíveis (ex.: o resumo do raciocínio do Claude, "Identificando quem está enviando...").
  const HIDDEN_FOR_SCREEN_READERS = ".sr-only, .visually-hidden, [class*='sr-only'], [class*='visually-hidden'], button, summary, [role='button']";
  function visibleText(el) {
    if (!el) return "";
    let text = el.innerText || "";
    for (const hidden of el.querySelectorAll(HIDDEN_FOR_SCREEN_READERS)) {
      const piece = (hidden.innerText || hidden.textContent || "").trim();
      if (piece) text = text.replace(piece, "");
    }
    return text.trim();
  }

  function status() {
    const replies = all(selectors.reply);
    const lastEl = replies.at(-1);
    const streaming = visible(first(selectors.stop)) || lastEl?.closest("[data-is-streaming='true']") != null;
    return { count: replies.length, last: visibleText(lastEl), streaming, url: location.href };
  }

  async function insert(input, text) {
    input.focus();
    if (input.tagName === "TEXTAREA") {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
      setter.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    document.execCommand("selectAll");
    document.execCommand("delete");
    // Colar preserva as quebras de linha nos editores ricos (ProseMirror, Quill).
    const data = new DataTransfer();
    data.setData("text/plain", text);
    input.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    // Alguns editores (Gemini) aplicam a colagem um instante depois: espera antes de digitar, para não colar duas vezes.
    for (let i = 0; i < 8 && !(input.innerText || "").trim(); i++) await sleep(150);
    if (!(input.innerText || "").trim()) document.execCommand("insertText", false, text);
  }

  async function submit(text) {
    const input = first(selectors.input);
    if (!input) return { ok: false, error: "Campo da IA não encontrado. Você está logado?" };
    await insert(input, text);
    await sleep(400);
    const filled = input.tagName === "TEXTAREA" ? input.value : input.innerText;
    if (!String(filled || "").trim()) return { ok: false, error: "Não consegui colar o texto na IA." };
    for (let i = 0; i < 25; i++) {
      const button = firstUsable(selectors.send);
      if (button) {
        button.click();
        return { ok: true };
      }
      await sleep(200);
    }
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    return { ok: true };
  }

  // Diagnóstico (Ajustes > Testar IA): quais seletores encontram algo nesta página e candidatos
  // para corrigir os que falharem. Com paste=true, cola um texto de teste e apaga (não envia).
  const describe = (el) => el && ({
    tag: el.tagName.toLowerCase(),
    id: el.id || "",
    testid: el.getAttribute("data-testid") || "",
    aria: (el.getAttribute("aria-label") || "").slice(0, 60),
    role: el.getAttribute("role") || "",
    cls: String(el.className?.baseVal ?? el.className ?? "").slice(0, 80),
    visible: visible(el),
    disabled: Boolean(el.disabled) || el.getAttribute("aria-disabled") === "true",
  });
  function probe() {
    const groups = {};
    for (const [group, list] of Object.entries(selectors)) {
      groups[group] = list.map((selector) => {
        let found = [];
        try { found = [...document.querySelectorAll(selector)]; } catch { return { selector, error: "seletor inválido" }; }
        return { selector, count: found.length, visible: found.filter(visible).length, sample: describe(found.at(-1)) };
      });
    }
    const candidates = {
      inputs: [...document.querySelectorAll("textarea, [contenteditable='true']")].filter(visible).slice(0, 6).map(describe),
      buttons: [...document.querySelectorAll("button")].filter((b) => visible(b) && /send|enviar|submit|stop|parar|interromper/i.test(`${b.getAttribute("aria-label") || ""} ${b.getAttribute("data-testid") || ""} ${b.className || ""}`)).slice(0, 10).map(describe),
    };
    // Possíveis blocos de resposta (marcas de autor/turno, markdown): mostra atributos data-* e o começo do texto.
    candidates.replies = [...document.querySelectorAll("article, [data-turn], [data-message-author-role], [data-testid*='turn'], [data-testid*='message'], .markdown")]
      .filter(visible).slice(-8).map((el) => ({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className?.baseVal ?? el.className ?? "").slice(0, 60),
        data: Object.fromEntries([...el.attributes].filter((a) => a.name.startsWith("data-") || a.name === "role").slice(0, 6).map((a) => [a.name, a.value.slice(0, 40)])),
        text: (el.innerText || "").trim().slice(0, 60),
      }));
    // Onde está o texto "##meta" (pergunta e resposta de teste o contêm): cadeia de elementos até a raiz.
    const chain = (el) => {
      const out = [];
      for (let n = el, i = 0; n && n.nodeType === 1 && i < 10; n = n.parentElement, i++) {
        out.push([
          n.tagName.toLowerCase(),
          n.id ? `#${n.id}` : "",
          String(n.className?.baseVal ?? n.className ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 4).map((c) => `.${c}`).join(""),
          [...n.attributes].filter((a) => a.name.startsWith("data-") || a.name === "role").slice(0, 4).map((a) => `[${a.name}=${a.value.slice(0, 30)}]`).join(""),
        ].join(""));
      }
      return out;
    };
    const textHits = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node && textHits.length < 4; node = walker.nextNode()) {
      if (/##meta/i.test(node.nodeValue || "")) textHits.push({ text: node.nodeValue.trim().slice(0, 60), chain: chain(node.parentElement) });
    }
    candidates.textHits = textHits;
    candidates.shadowHosts = [...document.querySelectorAll("*")].filter((el) => el.shadowRoot).slice(0, 5).map((el) => el.tagName.toLowerCase());
    candidates.iframes = [...document.querySelectorAll("iframe")].slice(0, 5).map((f) => (f.src || "").slice(0, 80));
    return { provider, url: location.href, title: document.title, groups, candidates, status: status() };
  }
  async function pasteTest() {
    const input = first(selectors.input);
    if (!input) return { ok: false, error: "Campo da IA não encontrado." };
    const sample = "Teste do Copiloto: este texto não será enviado.";
    const t0 = performance.now();
    await insert(input, sample);
    await sleep(400);
    const filled = String((input.tagName === "TEXTAREA" ? input.value : input.innerText) || "").trim();
    const button = firstUsable(selectors.send) || first(selectors.send);
    const sendState = describe(button);
    // Botões visíveis com o texto colado (o de enviar costuma aparecer só agora): ajuda a corrigir o seletor.
    const buttonsWithText = [...document.querySelectorAll("button")].filter(visible)
      .filter((b) => b.getAttribute("aria-label") || b.getAttribute("data-testid") || b.id).slice(-12).map(describe);
    // Limpa o campo para não deixar o texto de teste na IA.
    input.focus();
    if (input.tagName === "TEXTAREA") {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      document.execCommand("selectAll");
      document.execCommand("delete");
    }
    return {
      ok: filled.includes("Teste do Copiloto"),
      duplicated: filled.split("Teste do Copiloto").length > 2,
      ms: Math.round(performance.now() - t0),
      sendButton: sendState,
      buttonsWithText,
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type === "ai-diagnose") {
      (async () => ({ ...probe(), paste: message.paste ? await pasteTest() : null }))()
        .then(reply, (e) => reply({ error: e.message }));
      return true;
    }
    if (message.type === "ai-ping") {
      reply({ ready: !!first(selectors.input), provider, url: location.href });
    } else if (message.type === "ai-status") {
      reply(status());
    } else if (message.type === "ai-submit") {
      submit(message.text).then(reply, (e) => reply({ ok: false, error: e.message }));
      return true;
    }
    return false;
  });
})();
