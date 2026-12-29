import { paths } from '@/config/paths';

// The reason the browser parses the address is because it ignores tabs and turns backslashes into slashes, so a text check can miss a link to another site.
export const safeRedirect = (
  raw: string | null,
  fallback: string = paths.products.getHref(),
) => {
  if (!raw?.startsWith('/')) return fallback;
  const { origin } = window.location;
  return URL.canParse(raw, origin) && new URL(raw, origin).origin === origin
    ? raw
    : fallback;
};
