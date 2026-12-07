// Metadados de /game/play (a página é um componente de cliente e não pode exportá-los).
export const metadata = {
  title: "Entrar no jogo com PIN",
  description:
    "Digite o PIN de 6 dígitos mostrado pelo professor e jogue o quiz ao vivo pelo celular ou computador, sem instalar nada.",
  alternates: { canonical: "/game/play" },
  openGraph: { title: "Entrar no jogo com PIN | MenteAfiada", description: "Digite o PIN de 6 dígitos mostrado pelo professor e jogue o quiz ao vivo pelo celular ou computador, sem instalar nada.", url: "/game/play" },
  twitter: { card: "summary_large_image", title: "Entrar no jogo com PIN | MenteAfiada", description: "Digite o PIN de 6 dígitos mostrado pelo professor e jogue o quiz ao vivo pelo celular ou computador, sem instalar nada." },
};

export default function Layout({ children }) {
  return children;
}
