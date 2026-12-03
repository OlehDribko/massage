import { SERVICE_GROUPS } from '@/content/services';
import { fetchServices } from '@/lib/api/public';
import { logFailure } from '@/lib/api/diagnostics';
import { loadCatalogFrom } from '@/lib/booking/catalog';
import { localizeCatalog } from '@/lib/booking/catalogI18n';

/**
 * Cache tag of the public catalogue: revalidateTag(CATALOG_TAG) from a
 * future webhook (the backend calling the site when prices or sales
 * change) refreshes the cached pages at once.
 */
export const CATALOG_TAG = 'catalog';

/**
 * Catalogue for server-rendered pages: API services + editorial layer.
 * A slow API must not hold the page: after `timeoutMs` the page renders
 * without the catalogue (and says so) instead of waiting. Every failure is
 * logged once on the server (src/lib/api/diagnostics.js).
 *
 * `revalidate` (seconds): the cached pages (home, /reserver) keep the API
 * answer that long, shared by all languages, tagged CATALOG_TAG. Without
 * it (booking page of one service, llms.txt) nothing is cached. Only the
 * public catalogue is ever cached — never slots, sessions or bookings; the
 * backend checks price and slot again when a booking is made.
 *
 * `locale`: language of the names and texts (French from the API, others
 * from src/content/i18n).
 *
 * → `{ catalog, error }`: `catalog` null when unavailable, `error` the safe
 * summary (`kind`: timeout | network | http | invalid_response |
 * not_configured | transform).
 */
export async function loadCatalog({
  timeoutMs = 4000,
  locale = 'fr',
  revalidate,
} = {}) {
  const fetchCache = revalidate
    ? { next: { revalidate, tags: [CATALOG_TAG] } }
    : undefined;
  const result = await loadCatalogFrom(
    {
      fetchServices: (options) => fetchServices({ ...options, fetchCache }),
      groups: SERVICE_GROUPS,
      onError: logFailure,
    },
    { timeoutMs }
  );
  // Names and texts in the page's language (src/lib/booking/catalogI18n.js).
  return { ...result, catalog: localizeCatalog(result.catalog, locale) };
}

/**
 * Cached pages (ISR): a page regenerated in the background while the API
 * is down must not replace the last good one with « prestations
 * indisponibles ». Throwing makes Next.js keep serving the previous page
 * and try again on a later request. During `next build` there is no
 * previous page: it renders without the catalogue (and says so) and is
 * regenerated after `revalidate` seconds. A request with no cached page
 * at all (rare: cache lost) gets the error page (app/[lang]/error.js).
 */
export function keepLastGoodPage({ catalog, error }) {
  if (catalog !== null) return;
  // `next dev` renders on every request: show the notice there.
  if (process.env.NODE_ENV !== 'production') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  // No API configured: nothing to wait for.
  if (error?.kind === 'not_configured') return;
  throw new Error(
    `Catalogue unavailable (${error?.kind ?? 'unknown'}): page not regenerated`
  );
}
