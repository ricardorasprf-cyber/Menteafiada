// Cursos demonstrativos antigos (não ficam no banco). Saíram do catálogo em 07/12/2026 por não terem conteúdo;
// continuam aqui só para a rota de progresso reconhecer as aulas já marcadas por alunos (os dados não foram apagados).
export const DEFAULT_CATALOG = [
  {
    id: "mat-fundamental",
    isRealDbCourse: false,
    title: "Matemática Básica & Raciocínio Lógico",
    category: "Exatas",
    format: "Videoaulas + Apostila PDF",
    totalLessons: 10,
    workloadHours: 12,
    accessLevel: "free",
    description:
      "Operações fundamentais, frações, porcentagens, regra de três e resolução comentada de problemas.",
    icon: "📐",
    materialsCount: 4,
  },
  {
    id: "ciencias-natureza",
    isRealDbCourse: false,
    title: "Ciências da Natureza & Sustentabilidade",
    category: "Biológicas",
    format: "Videoaulas + Mapas Mentais",
    totalLessons: 8,
    workloadHours: 10,
    accessLevel: "free",
    description:
      "Ecologia, ciclos biogeoquímicos, biodiversidade e desafios ambientais contemporâneos.",
    icon: "🌿",
    materialsCount: 3,
  },
  {
    id: "redacao-dissertativa",
    isRealDbCourse: false,
    title: "Redação Nota Máxima & Argumentação",
    category: "Linguagens",
    format: "Curso Completo + E-book",
    totalLessons: 14,
    workloadHours: 20,
    accessLevel: "pro",
    description:
      "Estrutura dissertativa-argumentativa, repertório sociocultural, coesão e modelos comentados.",
    icon: "✍️",
    materialsCount: 6,
  },
  {
    id: "ebook-produtividade",
    isRealDbCourse: false,
    title: "Guia Prático de Memorização & Estudo Ativo",
    category: "E-book Exclusivo",
    format: "E-book PDF + Flashcards",
    totalLessons: 5,
    workloadHours: 6,
    accessLevel: "pro",
    description:
      "Técnicas de repetição espaçada, mapas mentais e preparação de alta performance para provas.",
    icon: "📘",
    materialsCount: 5,
  },
];

export const findDemoCourse = (id) => DEFAULT_CATALOG.find((course) => course.id === id) || null;
