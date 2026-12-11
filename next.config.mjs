/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: next.config.mjs
 * Objetivo: Configuração do Next.js 16 com rewrite interno de `/__clerk/:path*`
 * para `/api/clerk-proxy/:path*`, contornando a regra de pastas privadas `__`
 * do App Router e viabilizando o Proxy Reverso Oficial do Clerk na Vercel.
 * ============================================================================
 */

// Trava do ambiente local: o Clerk de teste nunca deve gravar no Supabase de
// produção (cadastros de teste chegaram a produção por esse caminho em 2026).
// Fora da Vercel, chaves de teste do Clerk com o banco de produção impedem a
// inicialização. Para liberar conscientemente: ALLOW_LOCAL_PRODUCTION_DATABASE=1.
const productionSupabaseUrl = "https://icstsnwdxvkcftiqhhai.supabase.co";
if (process.env.VERCEL !== "1" &&
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") &&
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().startsWith(productionSupabaseUrl) &&
    process.env.ALLOW_LOCAL_PRODUCTION_DATABASE !== "1") {
  throw new Error(
    "Ambiente local inseguro: Clerk de teste com o Supabase de produção. " +
    "Aponte NEXT_PUBLIC_SUPABASE_URL para um banco de desenvolvimento ou defina " +
    "ALLOW_LOCAL_PRODUCTION_DATABASE=1 por sua conta e risco.",
  );
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/creditos.txt",
        destination: "/quiz/creditos.txt",
        permanent: false,
      },
    ];
  },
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
