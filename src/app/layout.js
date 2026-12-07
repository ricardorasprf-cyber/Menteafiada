/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/app/layout.js
 * Objetivo: Layout raiz com acesso direto ao Clerk no domínio .net
 * e suporte ao proxy legado com a chave anterior.
 * ============================================================================
 */

import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { parsePublishableKey } from "@clerk/shared/keys";
import LocalizedClerkProvider from "@/app/components/LocalizedClerkProvider";
import { ThemeProvider } from "@/app/components/ThemeProvider";
import { LanguageProvider } from "@/contexts/LanguageContext";
import PlatformHeader from "@/app/components/PlatformHeader";
import VisitTracker from "@/app/components/VisitTracker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "MenteAfiada — Plataforma Educacional Gamificada",
  description:
    "Aprenda jogando, participe de Batalhas Oficiais na Arena, estude trilhas com videoaulas e e-books em PDF e emita certificados digitais.",
};

export default function RootLayout({ children }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
  const isProductionClerk = publishableKey.startsWith("pk_live_");

  const frontendApi = parsePublishableKey(publishableKey)?.frontendApi;
  // A chave do domínio novo aponta para a Frontend API verificada por DNS.
  const clerkProxyUrl =
    isProductionClerk && frontendApi !== "clerk.menteafiada.net"
      ? "https://menteafiada.vercel.app/__clerk"
      : undefined;

  return (
    <html lang="pt-BR" className="theme-classic" suppressHydrationWarning>
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col`}
        >
          <ThemeProvider>
            <LanguageProvider>
              <LocalizedClerkProvider
                proxyUrl={clerkProxyUrl}
                signInUrl="/sign-in"
                signUpUrl="/sign-up"
                signInFallbackRedirectUrl="/dashboard"
                signUpFallbackRedirectUrl="/completar-perfil"
              >
                <VisitTracker />
                <PlatformHeader />
                <div className="flex-1 flex flex-col">{children}</div>
              </LocalizedClerkProvider>
            </LanguageProvider>
          </ThemeProvider>
        </body>
      </html>
  );
}
