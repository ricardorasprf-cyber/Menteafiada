import { PRIVATE_PATHS, SITE_URL } from "@/lib/site";

// /robots.txt: libera as páginas públicas e afasta a busca das áreas logadas e da API.
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
