if (process.env.VERCEL === "1" && (
  process.env.VERCEL_ENV !== "preview" ||
  !["qa/pix-ciclos-preview", "qa/pix-institucional"].includes(process.env.VERCEL_GIT_COMMIT_REF) ||
  process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://gnbrajhnsvfyeswotbxp.supabase.co" ||
  !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") ||
  !process.env.CLERK_SECRET_KEY?.startsWith("sk_test_") ||
  !process.env.SUPABASE_SERVICE_ROLE_KEY
)) {
  throw new Error("Pix preview requires isolated QA configuration.");
}
/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: next.config.mjs
 * Objetivo: Configuração do Next.js 16 com rewrite interno de `/__clerk/:path*`
 * para `/api/clerk-proxy/:path*`, contornando a regra de pastas privadas `__`
 * do App Router e viabilizando o Proxy Reverso Oficial do Clerk na Vercel.
 * ============================================================================
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/__clerk/:path*",
        destination: "/api/clerk-proxy/:path*",
      },
    ];
  },
};

export default nextConfig;
