// CSV do catálogo de divulgação (separador ; ou ,), usado no navegador do painel do proprietário.
export const OUTREACH_CSV_FIELDS = [
  "phone", "org", "name", "segment", "city", "uf", "site", "source_url", "stars", "rating_reasons", "tools", "has_portal",
  "status", "email", "notes", "next_step", "first_contact_at", "last_incoming_at",
];

export function parseCsv(textValue) {
  const src = String(textValue ?? "").replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/)[0] || "";
  const sep = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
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

// Exporta com proteção contra fórmulas em planilhas (=, +, -, @).
export function toCsv(rows) {
  const cell = (value) => {
    const raw = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
    const safe = /^\s*[=+@-]/.test(raw) ? `'${raw}` : raw;
    return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [OUTREACH_CSV_FIELDS.join(";"), ...rows.map((r) => OUTREACH_CSV_FIELDS.map((f) => cell(r[f])).join(";"))].join("\n");
}
