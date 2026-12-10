/*
 * Domain and indexing rules from the environment. Plain module without
 * imports: read by src/config/site.js (the app) and next.config.mjs
 * (headers). Tested in tests/seo/site-config.test.mjs.
 */

// Hosts that must never end up in canonical / sitemap / JSON-LD.
const FORBIDDEN_HOSTS = [
  /^localhost$/,
  /^127\./,
  /example\.(com|org|net)$/,
  /\.vercel\.app$/,
  /\.netlify\.app$/,
];

/** Deployment environments (APP_ENV). Anything else counts as development. */
export const APP_ENVS = ['production', 'staging', 'preview', 'development'];

function resolveSiteUrl(value, warn) {
  if (!value) return null;

  try {
    const url = new URL(value);
    const forbidden = FORBIDDEN_HOSTS.some((re) => re.test(url.hostname));
    if (url.protocol !== 'https:' || forbidden) {
      warn(
        `[site] NEXT_PUBLIC_SITE_URL ignored (not a production https domain): ${value}`
      );
      return null;
    }
    return url.origin;
  } catch {
    warn(`[site] NEXT_PUBLIC_SITE_URL is not a valid URL: ${value}`);
    return null;
  }
}

/**
 * Domain and indexing from the environment — the same rules on any host
 * (Vercel today, Netlify later), no platform variable involved:
 *
 * - NEXT_PUBLIC_SITE_URL: public origin, e.g. "https://www.example-massage.fr".
 *   The one source of absolute URLs: metadataBase / canonical, hreflang,
 *   og:url, sitemap.xml, robots.txt and JSON-LD. Without it those URLs are
 *   omitted instead of pointing at a wrong host.
 * - APP_ENV: production | staging | preview | development (default
 *   development).
 * - SITE_INDEXABLE: "true" to let search engines index the site.
 *
 * Indexable only when all three agree: APP_ENV=production, SITE_INDEXABLE=true
 * and a valid NEXT_PUBLIC_SITE_URL. Otherwise every page is noindex and the
 * sitemap is empty. Server-side values, read at build time for static pages:
 * change them → rebuild. Pure (tests/seo/site-config.test.mjs).
 */
export function resolveSiteConfig(env = {}, warn = () => {}) {
  const siteUrl = resolveSiteUrl(env.NEXT_PUBLIC_SITE_URL, warn);
  const appEnv = APP_ENVS.includes(env.APP_ENV) ? env.APP_ENV : 'development';
  const indexRequested = env.SITE_INDEXABLE === 'true';
  const indexable =
    appEnv === 'production' && indexRequested && Boolean(siteUrl);

  if (appEnv === 'production' && indexRequested && !siteUrl) {
    warn(
      '[site] SITE_INDEXABLE=true without a valid NEXT_PUBLIC_SITE_URL — the build is noindex.'
    );
  }
  if (indexRequested && appEnv !== 'production') {
    warn(
      `[site] SITE_INDEXABLE=true ignored outside production (APP_ENV=${appEnv}).`
    );
  }
  return { siteUrl, appEnv, indexable };
}
