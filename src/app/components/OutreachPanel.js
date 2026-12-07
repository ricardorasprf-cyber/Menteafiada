/**
 * Painel do proprietário > Divulgação.
 * Catálogo de escolas com estrelas (potencial de fechar negócio), fila de próximos contatos,
 * contatos já feitos e a conversa completa registrada pela extensão Copiloto de Conversa.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTheme } from "@/app/components/ThemeProvider";
import { parseCsv, toCsv } from "@/lib/outreachCsv";

const STATUS = {
  prospect: { label: "A contatar", tone: "bg-slate-500/15 text-slate-500" },
  contatado: { label: "Contatado", tone: "bg-sky-500/15 text-sky-500" },
  conversando: { label: "Conversando", tone: "bg-indigo-500/15 text-indigo-400" },
  interessado: { label: "Interessado", tone: "bg-amber-500/15 text-amber-500" },
  teste: { label: "Teste liberado", tone: "bg-purple-500/15 text-purple-400" },
  assinou: { label: "Assinou", tone: "bg-emerald-500/15 text-emerald-500" },
  sem_resposta: { label: "Sem resposta", tone: "bg-slate-500/15 text-slate-400" },
  humano: { label: "Precisa de você", tone: "bg-rose-500/15 text-rose-500" },
  nao_quer: { label: "Não quer contato", tone: "bg-rose-900/20 text-rose-400" },
};
const FUNNEL = ["prospect", "contatado", "conversando", "interessado", "teste", "assinou"];

const STYLES = {
  "theme-classic": { card: "bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-200/50", sub: "bg-slate-50 border-slate-200", input: "bg-white border-slate-300 text-slate-900", muted: "text-slate-500", row: "border-slate-100 hover:bg-slate-50" },
  "theme-dark": { card: "bg-slate-900/90 border-slate-800 text-slate-100", sub: "bg-slate-950/70 border-slate-800", input: "bg-slate-950 border-slate-700 text-slate-100", muted: "text-slate-400", row: "border-slate-800 hover:bg-slate-800/40" },
  "theme-synthwave": { card: "bg-[#090d22]/95 border-fuchsia-500/40 text-cyan-50", sub: "bg-[#040612]/90 border-cyan-500/30", input: "bg-[#040612] border-cyan-500/40 text-cyan-100", muted: "text-cyan-300/70", row: "border-indigo-500/20 hover:bg-fuchsia-500/10" },
};

const fmtPhone = (p) => String(p || "").replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
const when = (v) => (v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const Stars = ({ n }) => (
  <span className="whitespace-nowrap text-amber-400" aria-label={`${n} de 5 estrelas`} title={`${n} de 5 estrelas`}>
    {"★".repeat(n)}<span className="opacity-25">{"★".repeat(5 - n)}</span>
  </span>
);

export function OutreachPanel() {
  const { theme } = useTheme();
  const s = STYLES[theme] || STYLES["theme-classic"];
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("next");
  const [filters, setFilters] = useState({ q: "", minStars: 1, uf: "", status: "" });
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    const res = await fetch("/api/admin/outreach", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) { setError("Não foi possível carregar a divulgação."); return; }
    setData(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/outreach", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json) => { if (active) setData(json); })
      .catch(() => { if (active) setError("Não foi possível carregar a divulgação."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    let active = true;
    fetch(`/api/admin/outreach/${selected}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => { if (active) setDetail(json); });
    return () => { active = false; };
  }, [selected]);

  const byId = useMemo(() => new Map((data?.prospects || []).map((p) => [p.id, p])), [data]);
  const ufs = useMemo(() => [...new Set((data?.prospects || []).map((p) => p.uf).filter(Boolean))].sort(), [data]);

  const matches = useCallback((p) => {
    const q = filters.q.trim().toLowerCase();
    return p.stars >= filters.minStars
      && (!filters.uf || p.uf === filters.uf)
      && (!filters.status || p.status === filters.status)
      && (!q || [p.org, p.name, p.city, p.segment, p.phone, p.email].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [filters]);

  const rows = useMemo(() => {
    if (!data) return [];
    if (tab === "next") return data.queue.map((q) => ({ ...byId.get(q.id), reason: q.reason, priority: q.priority })).filter((p) => p.id && matches(p));
    if (tab === "done") {
      return data.prospects.filter((p) => p.first_contact_at && matches(p))
        .sort((a, b) => Date.parse(b.last_incoming_at || b.last_outgoing_at || b.first_contact_at) - Date.parse(a.last_incoming_at || a.last_outgoing_at || a.first_contact_at));
    }
    return data.prospects.filter(matches);
  }, [data, tab, byId, matches]);

  async function patch(id, body) {
    const res = await fetch("/api/admin/outreach", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) });
    if (!res.ok) { setNotice("Não foi possível salvar."); return; }
    await load();
    if (selected === id) setDetail((d) => (d ? { ...d, prospect: { ...d.prospect, ...body } } : d));
  }

  async function importCsv(file) {
    const rowsIn = parseCsv(await file.text());
    const res = await fetch("/api/admin/outreach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: rowsIn, source: file.name }) });
    if (!res.ok) { setNotice("Falha na importação."); return; }
    const r = await res.json();
    setNotice(`Importação: ${r.added} novos, ${r.updated} atualizados, ${r.skipped} ignorados (sem WhatsApp ou instituição).`);
    await load();
  }

  function exportCsv() {
    const blob = new Blob(["﻿" + toCsv(data?.prospects || [])], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `divulgacao-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  if (error) return <div className={`rounded-3xl border p-8 ${s.card}`} role="alert">{error}</div>;
  if (!data) return <div className={`rounded-3xl border p-8 ${s.card}`}>Carregando divulgação…</div>;

  const c = data.counts;
  const cards = [
    ["Escolas no catálogo", c.total],
    ["Já contatadas", c.contacted],
    ["Responderam", c.replied],
    ["Interessadas ou em teste", c.byStatus.interessado + c.byStatus.teste],
    ["Assinaram", c.byStatus.assinou],
  ];

  return (
    <div className="space-y-6" data-testid="outreach-panel">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map(([label, value]) => (
          <div key={label} className={`rounded-3xl border p-5 ${s.card}`}>
            <span className={`text-[10px] font-black uppercase tracking-wider ${s.muted}`}>{label}</span>
            <p className="text-3xl font-black">{value}</p>
          </div>
        ))}
      </div>

      <div className={`rounded-3xl border p-5 ${s.card}`}>
        <h2 className="text-sm font-black uppercase tracking-wider mb-3">Funil</h2>
        <div className="flex flex-wrap gap-2">
          {FUNNEL.map((key) => (
            <button key={key} type="button" onClick={() => { setTab("all"); setFilters((f) => ({ ...f, status: f.status === key ? "" : key })); }}
              className={`rounded-2xl px-4 py-2 text-xs font-bold ${STATUS[key].tone} ${filters.status === key ? "ring-2 ring-purple-500" : ""}`}>
              {STATUS[key].label}: {c.byStatus[key]}
            </button>
          ))}
          {["humano", "sem_resposta", "nao_quer"].filter((k) => c.byStatus[k]).map((key) => (
            <span key={key} className={`rounded-2xl px-4 py-2 text-xs font-bold ${STATUS[key].tone}`}>{STATUS[key].label}: {c.byStatus[key]}</span>
          ))}
        </div>
      </div>

      <div className={`rounded-3xl border ${s.card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-inherit">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {[["next", `Próximos contatos (${data.queue.length})`], ["done", `Já contatados (${c.contacted})`], ["all", `Catálogo (${c.total})`]].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold ${tab === key ? "bg-purple-600 text-white" : s.sub + " border"}`}>{label}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold ${s.sub}`}>
              Importar CSV
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ""; }} />
            </label>
            <button type="button" onClick={exportCsv} className={`rounded-xl border px-3 py-2 text-xs font-bold ${s.sub}`}>Exportar CSV</button>
            <button type="button" onClick={load} className={`rounded-xl border px-3 py-2 text-xs font-bold ${s.sub}`}>Atualizar</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 p-5 pb-0">
          <input aria-label="Buscar" placeholder="Buscar escola, cidade, segmento, número" value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} className={`flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-sm ${s.input}`} />
          <select aria-label="Estrelas mínimas" value={filters.minStars} onChange={(e) => setFilters((f) => ({ ...f, minStars: Number(e.target.value) }))} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 1 ? "Todas as estrelas" : `${n}★ ou mais`}</option>)}
          </select>
          <select aria-label="UF" value={filters.uf} onChange={(e) => setFilters((f) => ({ ...f, uf: e.target.value }))} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`}>
            <option value="">Todas as UFs</option>
            {ufs.map((uf) => <option key={uf}>{uf}</option>)}
          </select>
          <select aria-label="Situação" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`}>
            <option value="">Todas as situações</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        {notice && <p className={`px-5 pt-3 text-sm font-semibold text-amber-500`} role="status">{notice}</p>}

        <div className="overflow-x-auto p-5">
          <table className="w-full text-sm" data-testid="outreach-table">
            <thead>
              <tr className={`text-left text-[10px] uppercase tracking-wider ${s.muted}`}>
                {tab === "next" && <th className="py-2 pr-3">#</th>}
                <th className="py-2 pr-3">Potencial</th>
                <th className="py-2 pr-3">Escola</th>
                <th className="py-2 pr-3">WhatsApp</th>
                <th className="py-2 pr-3">Sinais</th>
                <th className="py-2 pr-3">Situação</th>
                <th className="py-2 pr-3">{tab === "done" ? "Última atividade" : "Motivo"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className={`py-8 text-center ${s.muted}`}>Nada por aqui com esses filtros.</td></tr>}
              {rows.map((p, index) => (
                <tr key={p.id} className={`border-t cursor-pointer ${s.row}`} onClick={() => setSelected(p.id)}>
                  {tab === "next" && <td className="py-2 pr-3 font-bold">{index + 1}</td>}
                  <td className="py-2 pr-3"><Stars n={p.stars} /></td>
                  <td className="py-2 pr-3">
                    <div className="font-bold">{p.org}</div>
                    <div className={`text-xs ${s.muted}`}>{[p.segment, p.city && `${p.city}${p.uf ? "/" + p.uf : ""}`].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    <a href={`https://wa.me/${p.phone}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-emerald-500 font-semibold">{fmtPhone(p.phone)}</a>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {p.has_portal && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-500">Portal</span>}
                      {(p.tools || []).map((tool) => <span key={tool} className="rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-500">{tool}</span>)}
                    </div>
                  </td>
                  <td className="py-2 pr-3" onClick={(e) => e.stopPropagation()}>
                    <select aria-label={`Situação de ${p.org}`} value={p.status} onChange={(e) => patch(p.id, { status: e.target.value })}
                      className={`rounded-lg px-2 py-1 text-xs font-bold border-0 ${STATUS[p.status]?.tone || ""}`}>
                      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </td>
                  <td className={`py-2 pr-3 text-xs ${s.muted}`}>
                    {tab === "done" ? when(p.last_incoming_at || p.last_outgoing_at || p.first_contact_at) : p.reason || (p.rating_reasons || [])[0] || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/40" onClick={() => { setSelected(null); setDetail(null); }}>
          <aside role="dialog" aria-label="Detalhes do contato" className={`h-full w-full max-w-lg overflow-y-auto border-l p-6 ${s.card}`} onClick={(e) => e.stopPropagation()}>
            {!detail ? <p>Carregando…</p> : (
              <div className="space-y-4" data-testid="outreach-detail">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-black">{detail.prospect.org}</h3>
                    <p className={`text-sm ${s.muted}`}>{[detail.prospect.name, detail.prospect.segment, detail.prospect.city && `${detail.prospect.city}/${detail.prospect.uf || ""}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  <button type="button" aria-label="Fechar" onClick={() => { setSelected(null); setDetail(null); }} className="text-2xl leading-none">×</button>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold">Estrelas
                    <select value={detail.prospect.stars} onChange={(e) => patch(detail.prospect.id, { stars: Number(e.target.value) })} className={`ml-2 rounded-lg border px-2 py-1 ${s.input}`}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                    </select>
                  </label>
                  <a href={`https://wa.me/${detail.prospect.phone}`} target="_blank" rel="noreferrer" className="text-emerald-500 font-bold text-sm">WhatsApp {fmtPhone(detail.prospect.phone)}</a>
                </div>
                {(detail.prospect.rating_reasons || []).length > 0 && (
                  <div className={`rounded-2xl border p-3 text-sm ${s.sub}`}>
                    <strong className="text-xs uppercase">Por que essa nota</strong>
                    <ul className="list-disc pl-5">{detail.prospect.rating_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                    {detail.prospect.source_url && <a className="text-xs text-purple-500 underline" href={detail.prospect.source_url} target="_blank" rel="noreferrer">Fonte do WhatsApp</a>}
                  </div>
                )}
                <label className="block text-xs font-bold">Anotações
                  <textarea defaultValue={detail.prospect.notes || ""} rows={3} onBlur={(e) => e.target.value !== (detail.prospect.notes || "") && patch(detail.prospect.id, { notes: e.target.value })}
                    className={`mt-1 w-full rounded-xl border p-2 text-sm font-normal ${s.input}`} />
                </label>
                <div>
                  <h4 className="text-xs font-black uppercase mb-2">Conversa ({detail.messages.length})</h4>
                  {detail.messages.length === 0 && <p className={`text-sm ${s.muted}`}>Nenhuma mensagem registrada ainda.</p>}
                  <ol className="space-y-2">
                    {detail.messages.map((m) => (
                      <li key={m.id} className={`rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${m.direction === "out" ? "ml-8 bg-purple-600/15" : "mr-8 border " + s.sub}`}>
                        {m.body}
                        <div className={`text-[10px] mt-1 ${s.muted}`}>{m.direction === "out" ? (m.auto ? "Enviada automaticamente" : "Enviada") : "Recebida"} · {m.wa_time || when(m.recorded_at)}</div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase mb-2">Histórico</h4>
                  <ul className={`space-y-1 text-xs ${s.muted}`}>
                    {detail.events.map((e) => <li key={e.id}>{when(e.created_at)} · {e.kind}{e.detail?.text ? `: ${e.detail.text}` : e.detail?.to ? `: ${e.detail.from} → ${e.detail.to}` : ""}</li>)}
                  </ul>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
