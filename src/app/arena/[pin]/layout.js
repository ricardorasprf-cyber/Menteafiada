// Salas de batalha duram poucos minutos: ficam fora da busca. Título absoluto porque o título
// em texto de /arena encerra o modelo "%s | MenteAfiada" da raiz; openGraph e twitter próprios para
// não herdar o endereço e o título da página da Arena (o Next substitui esses objetos por inteiro).
const TITLE = "Sala da Arena | MenteAfiada";
const DESCRIPTION = "Sala oficial de batalha da Arena do MenteAfiada.";

export const metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: true },
  alternates: { canonical: null },
  openGraph: { type: "website", siteName: "MenteAfiada", locale: "pt_BR", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function Layout({ children }) {
  return children;
}
