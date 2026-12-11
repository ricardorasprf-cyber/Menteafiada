/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/middleware.js
 * Objetivo: Middleware de proteção de rotas com Clerk Auth, garantindo acesso
 * público às rotas de autenticação (`/sign-in`, `/sign-up`), proxy reverso
 * `/__clerk(.*)` e `/api/clerk-proxy(.*)`, webhooks, Arena e cron jobs.
 * ============================================================================
 */

import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/__clerk(.*)",
  "/api/clerk-proxy(.*)",
  "/planos(.*)",
  "/arena(.*)",
  "/game/play(.*)",
  "/api/game(.*)",
  "/api/arena(.*)",
  "/api/quizzes/official(.*)",
  "/api/webhooks/clerk(.*)",
  "/api/analytics/visits(.*)",
  "/api/cron/(.*)",
  // Extensão Copiloto de Conversa: autenticada pelo OUTREACH_SYNC_TOKEN dentro da rota.
  "/api/outreach/sync",
  // Arquivos para buscadores e redes sociais (sem isso o Clerk manda o robô para o login).
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image(.*)",
]);

// Quem não está logado vai para o /sign-in do próprio site. Sem isso, o Clerk usa o portal
// padrão (accounts.menteafiada.net), que não tem endereço configurado e dá erro no navegador.
export default clerkMiddleware(
  async (auth, req) => {
    if (!isPublicRoute(req)) {
      await auth.protect();
    }
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    "/((?!(?:quiz/)?creditos\\.txt$|api/webhooks/mercado-pago/?$|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/((?!api/webhooks/mercado-pago/?$)(?:api|trpc).*)",
  ],
};
