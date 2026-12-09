// Núcleo do Copiloto de Conversa: regras puras, sem acesso ao navegador.
// Carregado como script clássico (painel, service worker e content scripts) e pelo Node nos testes.
(function (root) {
  const STATUSES = [
    { key: "prospect", label: "A contatar" },
    { key: "contatado", label: "Contatado" },
    { key: "conversando", label: "Conversando" },
    { key: "interessado", label: "Interessado" },
    { key: "teste", label: "Teste liberado" },
    { key: "assinou", label: "Assinou" },
    { key: "sem_resposta", label: "Sem resposta" },
    { key: "humano", label: "Precisa de você" },
    { key: "nao_quer", label: "Não quer contato" },
  ];
  const STATUS_KEYS = STATUSES.map((s) => s.key);
  const AI_STATUSES = ["conversando", "interessado", "teste", "assinou", "nao_quer", "humano"];
  const CLOSED = new Set(["assinou", "nao_quer", "sem_resposta"]);

  // Roteiro da versão 0.4.5 (teste de 1 mês). O atual troca só o prazo do teste.
  const SCRIPT_045 = `Você vai me ajudar a conversar pelo WhatsApp com escolas e professores sobre o Mente Afiada (https://menteafiada.net), uma plataforma brasileira de aprendizagem gamificada.

O que o Mente Afiada oferece:
- quizzes ao vivo em sala (o professor projeta, os alunos entram por PIN no celular);
- Arena com batalhas e salas públicas;
- criação de quizzes com IA e importação em massa nos planos pagos;
- cursos com certificado e painel institucional para gestores acompanharem turmas;
- plano gratuito para experimentar; valores atualizados em https://menteafiada.net/planos.

Objetivo: despertar o interesse da pessoa em conhecer o Mente Afiada, sem pressa de vender.
- Comece convidando a pessoa a conhecer a plataforma e entender a rotina dela: se dá aula, em que nível, presencial ou EAD.
- Pergunte se ela já usa alguma plataforma gamificada ou de quiz nas aulas (como Kahoot, Quizizz, Wordwall ou Google Forms) e o que acha dela.
- Mostre, a partir do que ela contar, como o Mente Afiada pode ajudar (engajamento, revisão, avaliação rápida), sugerindo que ela entre em https://menteafiada.net e experimente o plano gratuito.
- Não ofereça o teste de 1 mês logo de início. Só ofereça quando a pessoa demonstrar interesse claro (pedir para testar, perguntar preço ou como usar com as turmas). Então peça o e-mail que ela vai usar no cadastro em https://menteafiada.net/sign-up.

Como escrever:
- Português do Brasil, tom humano, cordial e direto, como uma pessoa real digitando no WhatsApp.
- Mensagens curtas. Se precisar, divida em até 3 balões separados por uma linha em branco.
- Uma pergunta por vez. Responda exatamente o que a pessoa perguntou antes de avançar.
- Acompanhe o estilo da pessoa (formal ou informal) e use o nome dela quando souber.
- Sem listas, sem markdown, sem links repetidos, no máximo 1 emoji quando fizer sentido.
- Não invente preços, descontos, prazos ou recursos. Se não souber, diga que vai confirmar.
- Se perguntarem se é robô ou IA, diga com naturalidade que é o assistente virtual do Mente Afiada e que {atendente} acompanha a conversa.
- Se a pessoa pedir para parar, agradeça em uma frase curta e encerre.

Formato da sua resposta: escreva só o texto da mensagem para o WhatsApp. Na última linha, sempre, acrescente:
##meta status=<conversando|interessado|teste|assinou|nao_quer|humano>; email=<e-mail ou vazio>; proximo=<próximo passo em poucas palavras>
Use status=humano quando a conversa exigir uma decisão minha (negociação, reclamação, parceria, dúvida técnica que você não sabe).`;
  const DEFAULT_SCRIPT = SCRIPT_045.replace(
    "Não ofereça o teste de 1 mês logo de início.",
    "Não ofereça o teste gratuito de 15 dias do plano Educador Pro logo de início.",
  );

  // Roteiros padrão anteriores (0.4.5 com teste de 1 mês; antes, oferta do teste logo de início).
  // Cópia salva igual a um deles é atualizada; roteiro editado é mantido.
  const LEGACY_SCRIPTS = [SCRIPT_045, SCRIPT_045.replace("Objetivo: despertar o interesse da pessoa em conhecer o Mente Afiada, sem pressa de vender.\n- Comece convidando a pessoa a conhecer a plataforma e entender a rotina dela: se dá aula, em que nível, presencial ou EAD.\n- Pergunte se ela já usa alguma plataforma gamificada ou de quiz nas aulas (como Kahoot, Quizizz, Wordwall ou Google Forms) e o que acha dela.\n- Mostre, a partir do que ela contar, como o Mente Afiada pode ajudar (engajamento, revisão, avaliação rápida), sugerindo que ela entre em https://menteafiada.net e experimente o plano gratuito.\n- Não ofereça o teste de 1 mês logo de início. Só ofereça quando a pessoa demonstrar interesse claro (pedir para testar, perguntar preço ou como usar com as turmas). Então peça o e-mail que ela vai usar no cadastro em https://menteafiada.net/sign-up.", "Objetivo: entender a realidade da escola, mostrar como o Mente Afiada ajuda (engajamento nas aulas EAD e presenciais, revisão, avaliação rápida) e oferecer 1 mês de teste. Se a pessoa aceitar, peça o e-mail que ela vai usar no cadastro em https://menteafiada.net/sign-up.")];
  function upgradeScript(script) {
    const text = String(script ?? "").replace(/\r\n?/g, "\n").trim();
    return LEGACY_SCRIPTS.some((old) => old.trim() === text) ? DEFAULT_SCRIPT : script;
  }
  // Ajustes salvos + padrões (e roteiro antigo sem edições trocado pelo atual).
  function resolveSettings(saved = {}) {
    const settings = {
      ...DEFAULT_SETTINGS, ...saved,
      limits: { ...DEFAULT_SETTINGS.limits, ...(saved.limits || {}) },
      hours: { ...DEFAULT_SETTINGS.hours, ...(saved.hours || {}) },
    };
    if (saved.script) settings.script = upgradeScript(saved.script);
    return settings;
  }

  const DEFAULT_SETTINGS = {
    provider: "chatgpt",
    autoSend: false,
    attendant: "a equipe",
    script: DEFAULT_SCRIPT,
    limits: { perContactPerHour: 6, perDay: 60, newPerDay: 20, followUpDays: [2, 5] },
    hours: { start: 8, end: 20 },
    selectors: {},
    siteUrl: "https://menteafiada.net",
    syncToken: "",
    dailyBackup: true,
    autoSuggest: true,
  };

  const PROVIDERS = {
    chatgpt: { label: "ChatGPT", newChatUrl: "https://chatgpt.com/", match: /^https:\/\/chatgpt\.com\//, threadPattern: /\/c\/[\w-]+/ },
    gemini: { label: "Gemini", newChatUrl: "https://gemini.google.com/app", match: /^https:\/\/gemini\.google\.com\//, threadPattern: /\/app\/[\w-]+/ },
    claude: { label: "Claude", newChatUrl: "https://claude.ai/new", match: /^https:\/\/claude\.ai\//, threadPattern: /\/chat\/[\w-]+/ },
  };

  function normalizePhone(value) {
    let digits = String(value ?? "").replace(/\D/g, "");
    if (digits.startsWith("00")) digits = digits.slice(2);
    if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
    return digits.length >= 12 && digits.length <= 15 ? digits : "";
  }

  // data-id do WhatsApp Web: "false_5511999998888@c.us_3EB0..." (grupos usam @g.us e são ignorados).
  function parseMessageId(dataId) {
    const match = String(dataId ?? "").match(/^(true|false)_(\d+)@(c\.us|s\.whatsapp\.net|lid)_(.+)$/);
    if (!match) return null;
    return { fromMe: match[1] === "true", phone: match[3] === "lid" ? "" : match[2], jid: match[2], key: match[4] };
  }

  // Tolerante a mudanças do WhatsApp: direção pelo prefixo true_/false_ ou pela classe do balão.
  function parseMessageIdLoose(dataId, outHint = null) {
    const id = String(dataId ?? "");
    if (!id) return null;
    const strict = parseMessageId(id);
    if (strict) return strict;
    const prefix = id.match(/(?:^|[^a-z])(true|false)_/);
    const fromMe = prefix ? prefix[1] === "true" : outHint;
    if (fromMe === null || fromMe === undefined) return null;
    const j = id.match(/(\d{6,})@(c\.us|s\.whatsapp\.net|lid)/);
    return { fromMe, phone: j && j[2] !== "lid" ? j[1] : "", jid: j ? j[1] : "", key: id };
  }

  // Avisos do próprio WhatsApp que aparecem na conversa (não são falas de ninguém).
  const SYSTEM_NOTICE = /^(?:voc[eê]|you)\s+(?:programou|agendou|apagou|fixou|desafixou|bloqueou|desbloqueou|scheduled|deleted|pinned|unpinned|blocked|unblocked)\b|^(?:esta|essa)\s+mensagem\s+foi\s+apagada|^this message was deleted|^mensagem apagada|^as mensagens e (?:as )?liga[cç][oõ]es s[aã]o protegidas|^messages and calls are end-to-end encrypted/i;
  const isSystemNotice = (text) => SYSTEM_NOTICE.test(String(text ?? "").trim());

  function mergeMessages(stored = [], scraped = []) {
    const seen = new Set(stored.map((m) => m.id));
    const added = [];
    for (const message of scraped) {
      if (!message?.id || seen.has(message.id) || !String(message.text ?? "").trim() || isSystemNotice(message.text)) continue;
      seen.add(message.id);
      added.push({ id: message.id, dir: message.dir === "out" ? "out" : "in", text: String(message.text).trim(), at: message.at || null });
    }
    return { messages: [...stored, ...added], added };
  }

  // Chave de comparação de textos: só letras e números (o WhatsApp mostra emoji como imagem e muda espaços).
  const textKey = (text) => String(text ?? "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

  // Textos que a extensão mandou para este contato (últimos 7 dias): nunca contam como resposta dele.
  function rememberSent(contact, bubbles, now = Date.now()) {
    const fresh = (bubbles || []).map((b) => ({ key: textKey(b), at: now })).filter((e) => e.key);
    return [...(contact.sentTexts || []), ...fresh].filter((e) => e.at > now - 7 * 86400e3).slice(-60);
  }
  function markOwnMessages(scraped = [], sentTexts = []) {
    const own = new Set(sentTexts.map((e) => e.key));
    return scraped.map((m) => (m?.dir === "in" && own.has(textKey(m.text)) ? { ...m, dir: "out" } : m));
  }

  // O WhatsApp mostrou menos do que foi escrito (texto cortado no envio)?
  function looksTruncated(shown, intended) {
    const a = textKey(shown), b = textKey(intended);
    if (!b || a === b) return false;
    return b.startsWith(a) && a.length < b.length * 0.9;
  }

  // Mensagens que a IA pode ver: depois de "Nova conversa na IA", só as trocadas a partir dali.
  function contextMessages(contact) {
    const messages = contact?.messages || [];
    if (!contact?.contextReset) return messages;
    const { afterId } = contact.contextReset;
    if (!afterId) return messages;
    const index = messages.findIndex((m) => m.id === afterId);
    // Não achou: a mensagem de corte já saiu do histórico guardado (só ficaram as mais novas).
    return index >= 0 ? messages.slice(index + 1) : messages;
  }

  const lastMessage = (contact) => contact?.messages?.[contact.messages.length - 1] || null;
  const awaitingReply = (contact) => lastMessage(contact)?.dir === "in";

  const OPT_OUT = /\b(pare|parar|para de (me )?(mandar|enviar)|n[aã]o (me )?(mande|envie|chame)|n[aã]o quero (mais )?(receber|mensage\w*|contato|nada)|n[aã]o tenho interesse|sem interesse|me (tira|tire|remova|exclua)|remov\w+ (meu|o meu|esse) n[uú]mero|descadastr\w*|sair da lista|vou (te )?bloquear|stop|unsubscribe)\b|^\s*n[aã]o quero\.?\s*$/im;
  function detectOptOut(text) {
    return OPT_OUT.test(String(text ?? ""));
  }

  const transcript = (messages, attendant) =>
    messages.map((m) => `${m.dir === "in" ? "Contato" : attendant || "Nós"}: ${m.text}`).join("\n");

  const OPENING_FIRST = "Ainda não conversamos. Escreva a primeira mensagem de abordagem: curta, pessoal, sem parecer propaganda, citando a instituição se souber o nome, e terminando com uma pergunta simples.";
  const OPENING_AGAIN = "Escreva uma mensagem de retomada para reabrir esta conversa: curta, natural, lembrando de onde paramos, sem repetir a apresentação, terminando com uma pergunta simples.";

  // Marca de início: a extensão aproveita só o que vem entre ##inicio e ##meta. Assim, avisos e resumos de
  // raciocínio que a página da IA mostra junto da resposta ("O Claude respondeu:", "Identificando...") ficam de fora.
  const FORMAT_RULE = "Formato obrigatório: a primeira linha da sua resposta é exatamente ##inicio; depois vem só o texto para o WhatsApp; a última linha é a linha ##meta.";
  const FORMAT_REMINDER = "(comece com a linha ##inicio e termine com a linha ##meta)";

  // Quantas mensagens recentes vão em todo pedido: a IA sempre vê quem disse o quê, mesmo se a conversa dela se perder.
  const CONTEXT_LIMIT = 20;
  function recentTranscript(all) {
    const messages = all.filter((m) => !isSystemNotice(m.text));
    const recent = messages.slice(-CONTEXT_LIMIT);
    const omitted = messages.length - recent.length;
    const header = "Conversa no WhatsApp até agora (Nós = nossa equipe; Contato = a pessoa)" + (omitted ? `, só as últimas ${recent.length} de ${messages.length} mensagens` : "") + ":";
    return `${header}\n${transcript(recent, "Nós")}`;
  }

  // opening: true pede abertura (conversa nova) ou retomada (conversa antiga parada).
  // sinceIndex > 0: a conversa com a IA já existe (repete o contexto recente, sem o roteiro).
  function buildPrompt({ settings, contact, sinceIndex = 0, opening = false }) {
    const messages = contextMessages(contact);
    const attendant = settings.attendant || "a equipe";
    if (!sinceIndex) {
      const who = [
        contact.name && `Nome no WhatsApp: ${contact.name}`,
        contact.org && `Instituição: ${contact.org}`,
        contact.segment && `Segmento: ${contact.segment}`,
        contact.city && `Cidade: ${contact.city}${contact.uf ? "/" + contact.uf : ""}`,
        contact.site && `Site: ${contact.site}`,
        contact.notes && `Observações: ${contact.notes}`,
      ].filter(Boolean).join("\n");
      const script = String(settings.script || DEFAULT_SCRIPT).replaceAll("{atendente}", attendant);
      const body = !messages.length
        ? OPENING_FIRST
        : `${recentTranscript(messages)}\n\n${opening ? OPENING_AGAIN : "Escreva a próxima mensagem."}`;
      return `${script}\n\nContato:\n${who || "(sem dados)"}\n\n${body}\n\n${FORMAT_RULE}`;
    }
    const lines = messages.length ? `${recentTranscript(messages)}\n\n` : "";
    const ask = opening ? (messages.length ? OPENING_AGAIN : OPENING_FIRST) : "Escreva a próxima mensagem, respondendo à última mensagem do Contato.";
    return `${lines}${ask} ${FORMAT_REMINDER}`;
  }

  const AI_LABEL_LINE = /^\s*(?:o\s+|a\s+)?(?:claude|chatgpt|gemini)\s+(?:respondeu|disse|escreveu|responded|said|wrote)\s*:[^\n]*\n*/i;

  function parseAiReply(raw) {
    let text = String(raw ?? "").replace(/\r\n?/g, "\n").trim();
    // Com a marca ##inicio, descarta tudo o que veio antes dela (avisos e resumos da página da IA).
    const startLines = text.split("\n");
    let start = -1;
    startLines.forEach((line, i) => { if (/^\s*#{1,3}\s*in[ií]cio\b/i.test(line)) start = i; });
    if (start >= 0) text = startLines.slice(start + 1).join("\n").trim();
    const meta = { status: "", email: "", next: "" };
    const lines = text.split("\n");
    const metaIndex = lines.findIndex((line) => /^\s*#{1,3}\s*meta\b/i.test(line));
    let body = text;
    if (metaIndex >= 0) {
      const metaLine = lines.slice(metaIndex).join(" ");
      body = lines.slice(0, metaIndex).join("\n").trim();
      const field = (name) => metaLine.match(new RegExp(`${name}\\s*[=:]\\s*([^;\\n]*)`, "i"))?.[1]?.trim() || "";
      const status = field("status").toLowerCase().replace(/[^a-z_]/g, "");
      // A IA só define as situações do roteiro; "contatado" e "sem resposta" vêm dos envios reais.
      meta.status = AI_STATUSES.includes(status) ? status : "";
      const email = field("email").match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
      meta.email = email ? email[0].toLowerCase() : "";
      meta.next = field("proximo") || field("próximo");
    }
    // Aviso da página da IA lido junto com a resposta ("O Claude respondeu: ...", "ChatGPT disse:").
    body = body.replace(AI_LABEL_LINE, "").trim();
    body = body.replace(/^["“]|["”]$/g, "").replace(/\*\*(.+?)\*\*/g, "$1").trim();
    const bubbles = body.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const merged = bubbles.length > 3 ? [...bubbles.slice(0, 2), bubbles.slice(2).join("\n")] : bubbles;
    return { bubbles: merged, text: merged.join("\n\n"), ...meta };
  }

  function inHours(now, hours) {
    const h = new Date(now).getHours();
    return h >= hours.start && h < hours.end;
  }

  // Quando o auto-envio pode mandar a sugestão sozinho. Primeira mensagem nunca é automática.
  function canAutoSend({ settings, contact, sentLog = [], now = Date.now() }) {
    if (!settings.autoSend) return { ok: false, reason: "Auto-envio desligado" };
    if (contact.auto === false) return { ok: false, reason: "Auto-envio pausado neste contato" };
    if (contact.optOut || contact.status === "nao_quer") return { ok: false, reason: "Contato pediu para não receber mensagens" };
    if (contact.status === "humano") return { ok: false, reason: "Conversa aguardando você" };
    if (!awaitingReply(contact)) return { ok: false, reason: "Só responde quando o contato escreveu por último" };
    if (contact.autoAnsweredFor && contact.autoAnsweredFor === lastMessage(contact)?.id) return { ok: false, reason: "Esta mensagem já foi respondida automaticamente" };
    if (!inHours(now, settings.hours)) return { ok: false, reason: `Fora do horário (${settings.hours.start}h–${settings.hours.end}h)` };
    const hourAgo = now - 3600e3;
    const dayAgo = now - 86400e3;
    const contactHour = sentLog.filter((e) => e.phone === contact.phone && e.at > hourAgo).length;
    if (contactHour >= settings.limits.perContactPerHour) return { ok: false, reason: `Limite de ${settings.limits.perContactPerHour} respostas por contato nesta hora (Ajustes)` };
    if (sentLog.filter((e) => e.at > dayAgo).length >= settings.limits.perDay) return { ok: false, reason: `Limite de ${settings.limits.perDay} respostas por dia (Ajustes)` };
    return { ok: true, reason: "" };
  }

  // Pausa de leitura + digitação, para o ritmo de uma pessoa (4 s a 45 s por balão).
  function humanDelayMs(incoming, reply, random = Math.random) {
    const read = String(incoming ?? "").length * 45;
    const type = String(reply ?? "").length * 120;
    const jitter = 0.8 + random() * 0.5;
    return Math.round(Math.min(45000, Math.max(4000, (1500 + read + type) * jitter)));
  }

  function nextFollowUpAt(contact, settings, now = Date.now()) {
    const days = settings.limits.followUpDays || [];
    const count = contact.followUps || 0;
    if (count >= days.length) return null;
    return now + days[count] * 86400e3;
  }

  // Lista "Próximos contatos": responder primeiro, depois retornos vencidos, depois prospects novos.
  function suggestNextContacts(contacts, settings, now = Date.now()) {
    const list = Object.values(contacts || {});
    const items = [];
    for (const c of list) {
      if (c.optOut || c.status === "nao_quer" || c.status === "assinou") continue;
      if (c.status === "humano") items.push({ phone: c.phone, priority: 0, reason: "Precisa de você" });
      else if (awaitingReply(c)) items.push({ phone: c.phone, priority: 1, reason: "Aguardando resposta" });
      else if (c.nextFollowUpAt && c.nextFollowUpAt <= now && !CLOSED.has(c.status)) items.push({ phone: c.phone, priority: 2, reason: "Retorno agendado" });
    }
    const contactedToday = list.filter((c) => c.firstContactAt && c.firstContactAt > now - 86400e3).length;
    const room = Math.max(0, settings.limits.newPerDay - contactedToday);
    list
      .filter((c) => c.status === "prospect" && !c.messages?.length && !c.optOut)
      .sort((a, b) => (b.score || 0) - (a.score || 0) || String(a.org || a.name).localeCompare(String(b.org || b.name)))
      .slice(0, room)
      .forEach((c) => items.push({ phone: c.phone, priority: 3, reason: "Novo prospect" }));
    return items.sort((a, b) => a.priority - b.priority);
  }

  const CSV_FIELDS = ["phone", "name", "org", "segment", "city", "uf", "site", "source", "status", "email", "notes", "score"];
  function toCsv(contacts) {
    const esc = (v) => {
      const s = String(v ?? "");
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = Object.values(contacts || {}).map((c) => CSV_FIELDS.map((f) => esc(c[f])).join(";"));
    return [CSV_FIELDS.join(";"), ...rows].join("\n");
  }

  // Backup diário: acompanhamento completo de cada contato, com datas legíveis.
  const BACKUP_FIELDS = [
    "phone", "org", "name", "uf", "city", "score", "status", "email", "optOut", "notes",
    "firstContactAt", "lastOutgoingAt", "lastIncomingAt", "nextFollowUpAt", "messages", "lastMessage",
  ];
  function localDay(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function backupCsv(contacts) {
    const esc = (v) => {
      let s = String(v ?? "");
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const iso = (t) => (t ? new Date(t).toISOString() : "");
    const rows = Object.values(contacts || {})
      .sort((a, b) => (b.score || 0) - (a.score || 0) || String(a.org || a.name || "").localeCompare(String(b.org || b.name || "")))
      .map((c) => {
        const last = (c.messages || []).at(-1);
        const row = {
          ...c,
          optOut: c.optOut ? "sim" : "",
          firstContactAt: iso(c.firstContactAt), lastOutgoingAt: iso(c.lastOutgoingAt),
          lastIncomingAt: iso(c.lastIncomingAt), nextFollowUpAt: iso(c.nextFollowUpAt),
          messages: (c.messages || []).length,
          lastMessage: last ? `${last.dir === "in" ? "Recebida" : "Enviada"}: ${String(last.text || "").slice(0, 200)}` : "",
        };
        return BACKUP_FIELDS.map((f) => esc(row[f])).join(";");
      });
    return [BACKUP_FIELDS.join(";"), ...rows].join("\r\n");
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    const src = String(text ?? "").replace(/^﻿/, "");
    const sep = (src.split("\n")[0].match(/;/g) || []).length >= (src.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (quoted) {
        if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === sep) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && src[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const [header = [], ...data] = rows.filter((r) => r.some((c) => c.trim()));
    const keys = header.map((h) => h.trim().toLowerCase());
    return data.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
  }

  // Junta prospects importados sem apagar histórico de quem já existe.
  function importProspects(contacts, rows) {
    const next = { ...contacts };
    let added = 0, updated = 0, skipped = 0;
    for (const row of rows) {
      const phone = normalizePhone(row.phone || row.telefone || row.whatsapp);
      if (!phone) { skipped++; continue; }
      const current = next[phone];
      const fields = Object.fromEntries(CSV_FIELDS.filter((f) => f !== "phone" && f !== "status" && row[f]).map((f) => [f, f === "score" ? Number(row[f]) || 0 : row[f]]));
      if (current) { next[phone] = { ...current, ...fields, phone }; updated++; }
      else { next[phone] = { phone, status: STATUS_KEYS.includes(row.status) ? row.status : "prospect", messages: [], auto: true, createdAt: Date.now(), ...fields }; added++; }
    }
    return { contacts: next, added, updated, skipped };
  }

  // Catálogo vindo do site: cria prospects novos e atualiza dados de catálogo, sem tocar nas conversas.
  function mergeCatalog(contacts, catalog, now = Date.now()) {
    const next = { ...contacts };
    let added = 0;
    for (const item of catalog || []) {
      const phone = normalizePhone(item.phone);
      if (!phone) continue;
      const fields = {
        org: item.org || "", segment: item.segment || "", city: item.city || "", uf: item.uf || "", site: item.site || "",
        stars: Number(item.stars) || 3, score: Number(item.stars) || 3, reasons: item.reasons || [], tools: item.tools || [],
      };
      const current = next[phone];
      if (!current) {
        next[phone] = { phone, name: item.name || "", status: STATUS_KEYS.includes(item.status) ? item.status : "prospect", messages: [], auto: true, tracked: true, createdAt: now, notes: item.notes || "", ...fields };
        added++;
        continue;
      }
      const merged = { ...current, ...fields, tracked: true, name: current.name || item.name || "" };
      if (item.status === "nao_quer") Object.assign(merged, { status: "nao_quer", optOut: true, auto: false });
      else if (current.status === "prospect" && STATUS_KEYS.includes(item.status)) merged.status = item.status;
      next[phone] = merged;
    }
    return { contacts: next, added };
  }

  // Só contatos do catálogo ou adicionados por você são lidos, guardados e sincronizados.
  function isTracked(contact) {
    return !!contact && (contact.tracked === true || !!contact.org);
  }

  function pruneUntracked(contacts) {
    const next = {};
    const removed = [];
    for (const [phone, c] of Object.entries(contacts || {})) {
      if (isTracked(c)) next[phone] = c;
      else removed.push(phone);
    }
    return { contacts: next, removed };
  }

  // Contato adicionado à mão: começa com o auto-envio desligado.
  function trackContact(contacts, { phone, name, messages }, now = Date.now()) {
    const current = contacts[phone];
    if (isTracked(current)) return current;
    const merged = mergeMessages(current?.messages || [], messages || []).messages.slice(-400);
    const contact = {
      phone, name: name || current?.name || "", messages: merged,
      status: merged.length ? (merged.at(-1).dir === "in" ? "conversando" : "contatado") : "prospect",
      auto: false, tracked: true, manual: true, createdAt: current?.createdAt || now,
    };
    if (merged.some((m) => m.dir === "out")) contact.firstContactAt = now;
    if (merged.some((m) => m.dir === "in")) contact.lastIncomingAt = now - (merged.at(-1).dir === "in" ? 0 : 1);
    if (merged.some((m) => m.dir === "out")) contact.lastOutgoingAt = now - (merged.at(-1).dir === "out" ? 0 : 1);
    return contact;
  }

  // Resumo do diagnóstico da IA (Ajustes > Testar IA) em frases curtas.
  function diagnosisSummary(report) {
    const out = [];
    const page = report?.page;
    if (!page || page.error) {
      out.push(`❌ ${report?.provider || "IA"}: ${report?.error || page?.error || "a página não respondeu"}`);
      return out;
    }
    const found = (group) => (page.groups?.[group] || []).find((s) => s.count > 0);
    const input = found("input");
    out.push(input ? "✅ campo de texto encontrado" : "❌ campo de texto não encontrado (você está logado?)");
    const sendBtn = page.paste?.sendButton || (found("send") && found("send").sample);
    out.push(sendBtn ? (sendBtn.disabled ? "⚠️ botão de enviar encontrado, mas desativado" : "✅ botão de enviar encontrado") : "❌ botão de enviar não encontrado");
    if (page.paste) {
      out.push(!page.paste.ok ? "❌ não consegui colar o texto" : page.paste.duplicated ? "⚠️ o texto foi colado duas vezes" : `✅ colar funcionou (${(page.paste.ms / 1000).toFixed(1)} s)`);
    }
    const r = report.reply;
    if (r) {
      if (!r.started) out.push("❌ a resposta da IA não foi detectada na página (seletor de resposta)");
      else if (r.stable < 2) out.push("❌ a resposta começou, mas o fim não foi detectado");
      else {
        out.push(`✅ resposta lida: início em ${((r.firstMs || 0) / 1000).toFixed(1)} s, completa em ${(r.totalMs / 1000).toFixed(1)} s`);
        if (!r.hasMeta) out.push("⚠️ a linha ##meta não chegou no texto lido (a extensão espera 10 s a mais)");
        if (!r.parsed?.length) out.push("❌ a resposta foi lida, mas veio vazia depois de interpretada");
        if (!r.threadSaved) out.push("⚠️ o endereço da conversa na IA não foi reconhecido (cada pedido abre conversa nova)");
      }
      if (r.missedPolls > 2) out.push(`⚠️ a página da IA deixou de responder ${r.missedPolls} vezes durante a espera`);
    }
    if (report.ok === false && report.error) out.push(`❌ ${report.error}`);
    if (report.ok === false && page.title) out.push(`página aberta: «${String(page.title).slice(0, 60)}»`);
    return out;
  }

  const api = {
    diagnosisSummary, mergeCatalog, isTracked, pruneUntracked, trackContact, parseMessageIdLoose,
    STATUSES, STATUS_KEYS, DEFAULT_SCRIPT, DEFAULT_SETTINGS, PROVIDERS, CSV_FIELDS,
    normalizePhone, parseMessageId, mergeMessages, lastMessage, awaitingReply, detectOptOut,
    buildPrompt, parseAiReply, isSystemNotice, contextMessages, resolveSettings, upgradeScript, textKey, rememberSent, markOwnMessages, looksTruncated, CONTEXT_LIMIT, canAutoSend, humanDelayMs, nextFollowUpAt, suggestNextContacts,
    toCsv, parseCsv, importProspects, inHours, BACKUP_FIELDS, backupCsv, localDay,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MACore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
