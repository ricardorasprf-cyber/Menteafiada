import { PUBLIC_PAGES, SITE_URL } from "@/lib/site";

// /sitemap.xml com as páginas públicas.
export default function sitemap() {
  const lastModified = new Date();
  return PUBLIC_PAGES.map(({ path, changeFrequency, priority }) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
