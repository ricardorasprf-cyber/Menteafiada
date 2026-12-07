// Endereço público e textos de apresentação usados nos metadados (título, Open Graph, sitemap e robots).
export const SITE_URL = "https://menteafiada.net";
export const SITE_NAME = "MenteAfiada";
export const SITE_TITLE = "MenteAfiada — Quiz ao vivo para a sala de aula";
export const SITE_DESCRIPTION =
  "Crie quizzes, projete o PIN e a turma joga pelo celular, sem instalar nada. Ranking em tempo real, nuvem de palavras, intervalo com música, Arena com batalhas diárias e relatórios em PDF e CSV.";

// Páginas públicas que podem aparecer na busca.
export const PUBLIC_PAGES = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/arena", changeFrequency: "daily", priority: 0.8 },
  { path: "/planos", changeFrequency: "monthly", priority: 0.7 },
  { path: "/game/play", changeFrequency: "monthly", priority: 0.6 },
];

// Áreas privadas ou sem conteúdo para a busca.
export const PRIVATE_PATHS = ["/dashboard", "/api/", "/game/host", "/sign-in", "/sign-up", "/completar-perfil"];
