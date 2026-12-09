"use client";

// Imagem da questão (Arena): carregamento, segunda tentativa pelo wsrv.nl quando o
// endereço original falha e ampliação ao tocar. Use com key={url} para reiniciar o
// estado a cada questão.
import { useState } from "react";

const proxied = (url) => `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=800&output=webp`;

export default function QuestionImage({ url, alt, closeLabel = "✕" }) {
  const [src, setSrc] = useState(url);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  if (!url || failed) return null;

  return (
    <>
      <div
        data-testid="question-image"
        className="relative w-full flex items-center justify-center p-2.5 rounded-2xl border border-slate-400/30 bg-black/5 min-h-[140px] overflow-hidden"
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 z-10">
            <div className="w-7 h-7 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- endereço de qualquer domínio cadastrado pelo professor */}
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={() => setLoading(false)}
          onError={() => {
            if (src === url) {
              setSrc(proxied(url));
            } else {
              setLoading(false);
              setFailed(true);
            }
          }}
          onClick={() => setZoomed(true)}
          className={`max-h-52 w-auto max-w-full object-contain rounded-xl shadow-md transition-all duration-300 cursor-zoom-in ${
            loading ? "opacity-0 scale-95" : "opacity-100 scale-100"
          }`}
        />
      </div>

      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-[9999] cursor-zoom-out"
        >
          <div className="relative max-w-3xl max-h-[90vh] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- endereço de qualquer domínio cadastrado pelo professor */}
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-700"
            />
            <button
              type="button"
              aria-label={closeLabel}
              onClick={() => setZoomed(false)}
              className="absolute -top-3 -right-3 bg-slate-800 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold border border-slate-600 hover:bg-slate-700 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
