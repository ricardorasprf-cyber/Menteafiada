// Metadados de /arena (a página é um componente de cliente e não pode exportá-los).
export const metadata = {
  title: "Arena de batalhas ao vivo",
  description:
    "Batalhas oficiais de quiz todos os dias às 14h, 16h, 18h e 20h (horário de Brasília), ranking mensal e salas públicas de professores abertas agora.",
  alternates: { canonical: "/arena" },
  openGraph: { title: "Arena de batalhas ao vivo | MenteAfiada", description: "Batalhas oficiais de quiz todos os dias às 14h, 16h, 18h e 20h (horário de Brasília), ranking mensal e salas públicas de professores abertas agora.", url: "/arena" },
  twitter: { card: "summary_large_image", title: "Arena de batalhas ao vivo | MenteAfiada", description: "Batalhas oficiais de quiz todos os dias às 14h, 16h, 18h e 20h (horário de Brasília), ranking mensal e salas públicas de professores abertas agora." },
};

export default function Layout({ children }) {
  return children;
}
