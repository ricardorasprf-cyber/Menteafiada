"use client";

// Certificado de conclusão de curso com a marca MenteAfiada.
// - Tela: prévia em paisagem que se ajusta à largura (todas as medidas em cqw).
// - Impressão: só o certificado, numa folha A4 em paisagem (o resto da página some).
// Fica num portal no <body> para a regra de impressão esconder todo o restante.
// Antes de gerar, a pessoa confirma (ou corrige) o nome completo que sai no certificado,
// porque o nome do cadastro pode ser um apelido.
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const PRINT_CSS = `
@page { size: A4 landscape; margin: 0; }
@media print {
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  body > *:not([data-certificate-print]) { display: none !important; }
  [data-certificate-print] { position: static !important; inset: auto !important; background: none !important; padding: 0 !important; display: block !important; backdrop-filter: none !important; }
  [data-certificate-print] [data-print-hidden] { display: none !important; }
  [data-certificate-sheet] { width: 297mm !important; height: 209mm !important; max-width: none !important; border-radius: 0 !important; box-shadow: none !important; break-inside: avoid; page-break-after: avoid; }
  [data-certificate-print] * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

const subscribe = () => () => {};

export default function CourseCertificate({ studentName, courseName, hours, dateText, code, onClose, t }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [draftName, setDraftName] = useState(studentName || "");
  const [confirmedName, setConfirmedName] = useState(null);
  const cleanName = draftName.replace(/\s+/g, " ").trim();
  const validName = cleanName.length >= 3 && cleanName.length <= 80;
  if (!mounted) return null;

  if (!confirmedName) {
    return createPortal(
      <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center">
        <form
          data-testid="certificate-confirm"
          onSubmit={(event) => {
            event.preventDefault();
            if (validName) setConfirmedName(cleanName);
          }}
          className="w-full max-w-md bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4 border-4 border-purple-500"
        >
          <div className="space-y-1 text-center">
            <span className="text-3xl">🎓</span>
            <h2 className="text-xl font-black">{t("courses_cert_confirm_title")}</h2>
            <p className="text-sm text-slate-600">{t("courses_cert_confirm_text")}</p>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{t("courses_cert_confirm_label")}</span>
            <input
              data-testid="certificate-name-input"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              maxLength={80}
              autoFocus
              autoComplete="name"
              className="w-full rounded-xl border-2 border-slate-200 focus:border-purple-500 outline-none px-4 py-3 text-base font-semibold"
            />
          </label>
          {!validName && <p className="text-xs font-semibold text-rose-600">{t("courses_cert_confirm_invalid")}</p>}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              {t("courses_close")}
            </button>
            <button
              type="submit"
              data-testid="certificate-confirm-button"
              disabled={!validName}
              className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer shadow disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t("courses_cert_confirm_button")}
            </button>
          </div>
        </form>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      data-certificate-print
      data-testid="certificate-modal"
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex flex-col items-center justify-center gap-4"
    >
      <style>{PRINT_CSS}</style>

      <div
        data-certificate-sheet
        data-testid="certificate-sheet"
        className="@container relative w-full max-w-5xl aspect-[297/210] bg-white text-slate-900 shadow-2xl rounded-xl overflow-hidden font-sans"
      >
        {/* Moldura com o degradê da marca */}
        <div className="absolute inset-0 bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500" />
        <div className="absolute inset-[1.4cqw] bg-white rounded-[0.6cqw]" />
        <div className="absolute inset-[2.2cqw] rounded-[0.4cqw] border-[0.15cqw] border-purple-300" />
        {/* Detalhes decorativos */}
        <div className="absolute -top-[8cqw] -right-[8cqw] w-[24cqw] h-[24cqw] rounded-full bg-purple-100/70" />
        <div className="absolute -bottom-[9cqw] -left-[9cqw] w-[26cqw] h-[26cqw] rounded-full bg-indigo-100/70" />

        <div className="relative h-full flex flex-col px-[6cqw] pt-[4.2cqw] pb-[3.6cqw]">
          {/* Marca */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-[1cqw]">
              <div className="w-[4.4cqw] h-[4.4cqw] rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 p-[0.25cqw]">
                <div className="w-full h-full rounded-full bg-[#0b1024] flex items-center justify-center text-[2.3cqw] leading-none">
                  🧠
                </div>
              </div>
              <span className="text-[2.6cqw] font-extrabold tracking-tight leading-none">
                Mente<span className="text-indigo-600">Afiada</span>
              </span>
            </div>
            <span className="text-[1.15cqw] font-bold uppercase tracking-[0.2em] text-purple-700">
              {t("courses_platform")}
            </span>
          </div>

          {/* Conteúdo */}
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <h2 className="text-[4.4cqw] font-black uppercase tracking-[0.12em] leading-none bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 bg-clip-text text-transparent">
              {t("courses_cert_title")}
            </h2>
            <div className="mt-[1.2cqw] flex items-center gap-[0.8cqw]">
              <span className="h-[0.15cqw] w-[8cqw] bg-purple-300" />
              <span className="text-[1.4cqw] text-purple-500">✦</span>
              <span className="h-[0.15cqw] w-[8cqw] bg-purple-300" />
            </div>
            <p className="mt-[2cqw] text-[1.7cqw] text-slate-600">{t("courses_cert_intro")}</p>
            <p data-testid="certificate-name" className="mt-[0.8cqw] text-[4.2cqw] font-serif font-bold italic text-slate-900 leading-tight max-w-[80cqw] break-words">
              {confirmedName}
            </p>
            <span className="mt-[0.6cqw] h-[0.12cqw] w-[44cqw] bg-slate-300" />
            <p className="mt-[1.6cqw] text-[1.7cqw] text-slate-600 max-w-[70cqw]">{t("courses_cert_completed")}</p>
            <p className="mt-[0.6cqw] text-[2.5cqw] font-extrabold text-indigo-700 leading-snug max-w-[78cqw] break-words">
              {courseName}
            </p>
            <p className="mt-[0.8cqw] text-[1.7cqw] text-slate-600">{t("courses_cert_workload", { hours })}</p>
          </div>

          {/* Data, selo e assinatura */}
          <div className="grid grid-cols-3 items-end gap-[2cqw]">
            <div className="text-left">
              <p className="text-[1.6cqw] font-bold text-slate-800">{dateText}</p>
              <span className="block mt-[0.5cqw] h-[0.12cqw] w-full bg-slate-300" />
              <p className="mt-[0.5cqw] text-[1.1cqw] uppercase tracking-widest text-slate-500">{t("courses_cert_date_label")}</p>
            </div>
            <div className="flex justify-center">
              <div className="w-[11.5cqw] h-[11.5cqw] rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 p-[0.35cqw] shadow-lg">
                <div className="w-full h-full rounded-full border-[0.2cqw] border-dashed border-white/70 flex flex-col items-center justify-center text-white text-center">
                  <span className="text-[2.6cqw] leading-none">🏅</span>
                  <span className="mt-[0.3cqw] text-[0.95cqw] font-black uppercase tracking-wide leading-none">MenteAfiada</span>
                  <span className="mt-[0.2cqw] max-w-[8.5cqw] text-[0.66cqw] font-semibold uppercase tracking-wide leading-tight opacity-90">{t("courses_cert_seal")}</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[2cqw] font-serif italic text-indigo-700 leading-none">MenteAfiada</p>
              <span className="block mt-[0.5cqw] h-[0.12cqw] w-full bg-slate-300" />
              <p className="mt-[0.5cqw] text-[1.1cqw] uppercase tracking-widest text-slate-500">{t("courses_platform")}</p>
            </div>
          </div>

          <p data-testid="certificate-code" className="mt-[1.6cqw] text-center text-[1.05cqw] font-mono text-slate-500">
            {t("courses_authenticity", { code })}
          </p>
        </div>
      </div>

      <div data-print-hidden className="flex gap-3 w-full max-w-md">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-3 rounded-xl bg-white/90 hover:bg-white text-slate-800 text-xs font-bold cursor-pointer"
        >
          {t("courses_close")}
        </button>
        <button
          type="button"
          data-testid="certificate-print"
          onClick={() => window.print()}
          className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer shadow"
        >
          {t("courses_print")}
        </button>
      </div>
    </div>,
    document.body
  );
}
