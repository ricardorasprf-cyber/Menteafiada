"use client";

// ClerkProvider com o idioma escolhido no site: o widget de login e cadastro
// acompanha o seletor PT-BR / EN / ES / FR do cabeçalho.
import { ClerkProvider } from "@clerk/nextjs";
import { enUS, esES, frFR, ptBR } from "@clerk/localizations";
import { useLanguage } from "@/contexts/LanguageContext";

const localizations = { pt: ptBR, en: enUS, es: esES, fr: frFR };

export default function LocalizedClerkProvider({ children, ...props }) {
  const { language } = useLanguage();
  return (
    <ClerkProvider {...props} localization={localizations[language] ?? ptBR}>
      {children}
    </ClerkProvider>
  );
}
