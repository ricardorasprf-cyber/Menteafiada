import { ImageResponse } from "next/og";

// Desenho da imagem de compartilhamento (1200×630 com o raio da marca), usado pela raiz e por rotas aninhadas
// que não herdam a imagem do arquivo opengraph-image da raiz.
export function renderShareImage(size) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          gap: 64,
          background: "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 55%, #831843 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <svg width="260" height="260" viewBox="0 0 64 64">
          <defs>
            <linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4f46e5" />
              <stop offset="0.55" stopColor="#9333ea" />
              <stop offset="1" stopColor="#ec4899" />
            </linearGradient>
            <linearGradient id="raio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fef08a" />
              <stop offset="1" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill="url(#fundo)" />
          <path
            d="M36.5 6 14 36h14.5L24 58l26-33H35z"
            fill="url(#raio)"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 700 }}>
          <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2 }}>MenteAfiada</div>
          <div style={{ fontSize: 44, fontWeight: 700, color: "#fde68a", lineHeight: 1.15 }}>
            Quiz ao vivo para a sala de aula
          </div>
          <div style={{ fontSize: 28, color: "#e0e7ff", lineHeight: 1.35 }}>
            Projete o PIN, a turma joga pelo celular. Ranking, Arena e relatórios.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
