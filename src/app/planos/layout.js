// Metadados de /planos (a página é um componente de cliente e não pode exportá-los).
export const metadata = {
  title: "Planos e preços",
  description:
    "Comece grátis com o plano Explorador e veja os planos para alunos, professores e instituições: IA para gerar questões, mais salas ao vivo e turmas maiores.",
  alternates: { canonical: "/planos" },
  openGraph: { title: "Planos e preços | MenteAfiada", description: "Comece grátis com o plano Explorador e veja os planos para alunos, professores e instituições: IA para gerar questões, mais salas ao vivo e turmas maiores.", url: "/planos" },
  twitter: { card: "summary_large_image", title: "Planos e preços | MenteAfiada", description: "Comece grátis com o plano Explorador e veja os planos para alunos, professores e instituições: IA para gerar questões, mais salas ao vivo e turmas maiores." },
};

export default function Layout({ children }) {
  return children;
}
