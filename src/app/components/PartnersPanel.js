"use client";
// Painel do proprietário: parceiros (influenciadores), cupons, usos e comissões.
import { useCallback, useEffect, useState } from "react";
import { useTheme } from "@/app/components/ThemeProvider";

const STYLES = {
  "theme-classic": { card: "bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-200/50", sub: "bg-slate-50 border-slate-200", input: "bg-white border-slate-300 text-slate-900", muted: "text-slate-500", row: "border-slate-100" },
  "theme-dark": { card: "bg-slate-900/90 border-slate-800 text-slate-100", sub: "bg-slate-950/70 border-slate-800", input: "bg-slate-950 border-slate-700 text-slate-100", muted: "text-slate-400", row: "border-slate-800" },
  "theme-synthwave": { card: "bg-[#090d22]/95 border-fuchsia-500/40 text-cyan-50", sub: "bg-[#040612]/90 border-cyan-500/30", input: "bg-[#040612] border-cyan-500/40 text-cyan-100", muted: "text-cyan-300/70", row: "border-indigo-500/20" },
};
const STATE = {
  trial: ["Em teste", "bg-sky-100 text-sky-800"],
  expired: ["Teste encerrado", "bg-slate-200 text-slate-700"],
  subscribed: ["Assinou", "bg-emerald-100 text-emerald-800"],
  refunded: ["Estornado", "bg-rose-100 text-rose-800"],
  pending: ["Pagamento em análise", "bg-amber-100 text-amber-800"],
};
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—");
const EMPTY = { name: "", code: "", commission_pct: 30, platform: "YouTube", profile_url: "", contact: "" };

export function PartnersPanel() {
  const { theme } = useTheme();
  const s = STYLES[theme] || STYLES["theme-classic"];
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/partners", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) { setError("Não foi possível carregar os parceiros."); return; }
    setError("");
    setData(await res.json());
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/partners", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json) => alive && setData(json))
      .catch(() => alive && setError("Não foi possível carregar os parceiros."));
    return () => { alive = false; };
  }, []);

  async function create(event) {
    event.preventDefault();
    const res = await fetch("/api/admin/partners", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => null);
    if (res.ok) { setNotice(`Cupom ${json.partner.code} criado.`); setForm(EMPTY); await load(); }
    else setNotice(json?.error === "code_taken" ? "Este código já está em uso." : "Confira o nome e o código (3 a 20 letras ou números).");
  }

  async function toggle(p) {
    await fetch("/api/admin/partners", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, active: !p.active }) });
    await load();
  }

  async function markPaid(use) {
    if (!window.confirm(`Registrar o pagamento de ${money(use.commission)} ao parceiro?`)) return;
    const res = await fetch("/api/admin/partners", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ redemptionId: use.id, amount: use.commission }) });
    setNotice(res.ok ? "Pagamento da comissão registrado." : "Não foi possível registrar o pagamento.");
    await load();
  }

  if (error) return <div className={`rounded-3xl border p-8 ${s.card}`} role="alert">{error}</div>;
  if (!data) return <div className={`rounded-3xl border p-8 ${s.card}`}>Carregando parceiros…</div>;

  const totals = data.partners.reduce((t, p) => ({
    redemptions: t.redemptions + p.redemptions, subscribed: t.subscribed + p.subscribed,
    due: t.due + p.commissionDue, paid: t.paid + p.commissionPaid,
  }), { redemptions: 0, subscribed: 0, due: 0, paid: 0 });
  const site = typeof window !== "undefined" ? window.location.origin : "https://menteafiada.net";

  return (
    <div className="space-y-6" data-testid="partners-panel">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[["Cupons usados", totals.redemptions], ["Assinaram", totals.subscribed], ["Comissão a pagar", money(totals.due)], ["Comissão paga", money(totals.paid)]].map(([label, value]) => (
          <div key={label} className={`rounded-3xl border p-5 ${s.card}`}>
            <span className={`text-[10px] font-black uppercase tracking-wider ${s.muted}`}>{label}</span>
            <p className="text-2xl font-black">{value}</p>
          </div>
        ))}
      </div>

      <form onSubmit={create} className={`rounded-3xl border p-5 space-y-3 ${s.card}`} data-testid="partner-form">
        <h2 className="text-sm font-black uppercase tracking-wider">Novo parceiro</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required aria-label="Nome do parceiro" placeholder="Nome do parceiro" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`} />
          <input required aria-label="Código do cupom" placeholder="Código do cupom (ex.: PROFSAM)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className={`rounded-xl border px-3 py-2 text-sm uppercase ${s.input}`} />
          <label className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${s.input}`}>
            Comissão (%)
            <input aria-label="Comissão (%)" type="number" min="0" max="100" step="0.5" value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: e.target.value })} className="w-20 bg-transparent outline-none" />
          </label>
          <select aria-label="Plataforma" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`}>
            {["YouTube", "Instagram", "TikTok", "Outra"].map((p) => <option key={p}>{p}</option>)}
          </select>
          <input aria-label="Perfil (link)" placeholder="Link do perfil" value={form.profile_url} onChange={(e) => setForm({ ...form, profile_url: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`} />
          <input aria-label="Contato" placeholder="Contato (e-mail ou WhatsApp)" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${s.input}`} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-extrabold text-white">Criar cupom</button>
          <span className={`text-xs ${s.muted}`}>Quem usa o cupom ganha 15 dias de Educador Pro. O parceiro recebe o percentual do primeiro pagamento (mensal ou anual) de cada conta que assinar.</span>
        </div>
        {notice && <p className="text-sm font-semibold" role="status" data-testid="partner-notice">{notice}</p>}
      </form>

      <div className={`rounded-3xl border overflow-x-auto ${s.card}`}>
        <table className="w-full text-sm" data-testid="partners-table">
          <thead>
            <tr className={`text-left text-[10px] uppercase tracking-wider ${s.muted}`}>
              <th className="p-3">Parceiro</th><th className="p-3">Cupom</th><th className="p-3">Comissão</th><th className="p-3">Usos</th>
              <th className="p-3">Em teste</th><th className="p-3">Assinaram</th><th className="p-3">A pagar</th><th className="p-3">Pago</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {data.partners.length === 0 && <tr><td colSpan={9} className={`p-6 text-center ${s.muted}`}>Nenhum parceiro cadastrado.</td></tr>}
            {data.partners.map((p) => (
              <tr key={p.id} className={`border-t ${s.row}`} data-testid={`partner-row-${p.code}`}>
                <td className="p-3">
                  <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className="font-bold text-left underline-offset-2 hover:underline">{p.name}</button>
                  <div className={`text-xs ${s.muted}`}>{p.platform}{p.contact ? ` · ${p.contact}` : ""}</div>
                </td>
                <td className="p-3">
                  <span className="font-mono font-bold">{p.code}</span>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(`${site}/planos/cupom/${p.code}`)} className={`ml-2 text-xs underline ${s.muted}`}>copiar link</button>
                </td>
                <td className="p-3">{Number(p.commission_pct)}%</td>
                <td className="p-3">{p.redemptions}</td>
                <td className="p-3">{p.inTrial}</td>
                <td className="p-3">{p.subscribed}</td>
                <td className="p-3 font-bold">{money(p.commissionDue)}</td>
                <td className="p-3">{money(p.commissionPaid)}</td>
                <td className="p-3">
                  <button type="button" onClick={() => toggle(p)} className={`rounded-lg border px-2 py-1 text-xs font-bold ${s.sub}`}>{p.active ? "Desativar" : "Reativar"}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className={`rounded-3xl border p-5 space-y-3 ${s.card}`} data-testid="partner-uses">
          <h2 className="text-sm font-black uppercase tracking-wider">Usos do cupom {data.partners.find((p) => p.id === open)?.code}</h2>
          {data.uses.filter((u) => u.partner_id === open).length === 0 ? (
            <p className={s.muted}>Ninguém usou este cupom ainda.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-[10px] uppercase tracking-wider ${s.muted}`}>
                  <th className="p-2">Conta</th><th className="p-2">Usou em</th><th className="p-2">Situação</th><th className="p-2">1º pagamento</th><th className="p-2">Comissão</th><th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {data.uses.filter((u) => u.partner_id === open).map((u) => (
                  <tr key={u.id} className={`border-t ${s.row}`}>
                    <td className="p-2">{u.email || u.clerk_id}</td>
                    <td className="p-2">{date(u.redeemed_at)}</td>
                    <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATE[u.state][1]}`}>{STATE[u.state][0]}</span></td>
                    <td className="p-2">{u.payment ? `${money(u.payment.amount)} (${u.payment.billing_cycle === "monthly" ? "mensal" : "anual"}) em ${date(u.payment.paid_at)}` : "—"}</td>
                    <td className="p-2 font-bold">{u.state === "subscribed" ? money(u.commission) : "—"}</td>
                    <td className="p-2">
                      {u.paid ? <span className="text-xs font-bold text-emerald-600">Pago em {date(u.commission_paid_at)} ({money(u.commission_paid_amount)})</span>
                        : u.state === "subscribed" ? <button type="button" onClick={() => markPaid(u)} className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-bold text-white">Marcar como paga</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
