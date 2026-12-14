// Categorias de hinos e suas cores (usadas no painel, no editor de escalas e na tela pública)

export const HYMN_CATEGORIES = ["Pentecostal", "Worship", "Outro"] as const;
export type HymnCategory = (typeof HYMN_CATEGORIES)[number];

const BADGE_CLASSES: Record<HymnCategory, string> = {
  Pentecostal: "bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200/80",
  Worship: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/80",
  Outro: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80"
};

/** Cor da faixa lateral e do pontinho de cada categoria. */
export const CATEGORY_ACCENT: Record<HymnCategory, { bar: string; dot: string }> = {
  Pentecostal: { bar: "bg-purple-500", dot: "bg-purple-500" },
  Worship: { bar: "bg-sky-500", dot: "bg-sky-500" },
  Outro: { bar: "bg-emerald-500", dot: "bg-emerald-500" }
};

/** Converte o valor salvo no banco para uma das 3 categorias (valores antigos viram "Outro"). */
export function normalizeHymnCategory(raw: string | null | undefined): HymnCategory | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  const found = HYMN_CATEGORIES.find((c) => c.toLowerCase() === value.toLowerCase());
  return found ?? "Outro";
}

/** Texto e cor da etiqueta. Em "Outro", mostra o estilo (ex.: Forró) quando informado. */
export function getHymnCategoryBadge(
  category: string | null | undefined,
  musicStyle: string | null | undefined
): { label: string; className: string } | null {
  const normalized = normalizeHymnCategory(category);
  if (!normalized) return null;

  let label: string = normalized;
  if (normalized === "Outro") {
    const style = (musicStyle ?? "").trim();
    const legacy = (category ?? "").trim();
    label = style || (legacy.toLowerCase() !== "outro" ? legacy : "Outro");
  }

  return { label, className: BADGE_CLASSES[normalized] };
}

/** Aceita só links http/https (evita links quebrados ou perigosos). */
export function sanitizeHymnLink(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Pega o código do vídeo de um link do YouTube (youtube.com/watch?v=, youtu.be/, shorts, embed). */
export function getYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host === "youtube.com") {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const parts = u.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live"].includes(parts[0]) && parts[1]) return parts[1];
    }
  } catch {
    return null;
  }
  return null;
}

/** Cor do ícone quando o hino não tem capa do YouTube. */
export const CATEGORY_ICON_CLASSES: Record<HymnCategory, string> = {
  Pentecostal: "bg-purple-100 text-purple-700",
  Worship: "bg-blue-100 text-blue-700",
  Outro: "bg-green-100 text-green-700"
};
