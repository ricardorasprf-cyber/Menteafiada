import { renderShareImage } from "@/lib/shareImage";

// Imagem de compartilhamento (WhatsApp, redes sociais, buscadores).
export const alt = "MenteAfiada — Quiz ao vivo para a sala de aula";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderShareImage(size);
}
