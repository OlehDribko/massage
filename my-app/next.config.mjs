import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { securityHeaders } from './src/config/security.mjs';
import { resolveSiteConfig } from './src/config/siteEnv.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No « X-Powered-By: Next.js » on responses.
  poweredByHeader: false,
  // Required: Next.js was inferring /Users/olegdribko/ as root (extra lockfile
  // outside the project), which made dev compile scan huge trees → RAM freeze.
  turbopack: {
    root: __dirname,
  },
  // Motion (test): React <ViewTransition> on route changes (app/layout.js).
  // Photos that must stay sharp (portrait, Endosphères) use quality 90.
  images: {
    qualities: [75, 90],
  },
  experimental: {
    viewTransition: true,
    // 404 document for URLs without a page (app/global-not-found.js): the
    // root layout lives under [lang], so there is no app/not-found.js.
    globalNotFound: true,
  },
  // Security headers and, while the build is not indexable (preview, no
  // domain, SITE_INDEXABLE unset), X-Robots-Tag: noindex on every file.
  async headers() {
    const { indexable } = resolveSiteConfig(process.env);
    return [
      {
        source: '/:path*',
        headers: securityHeaders({
          indexable,
          apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
          authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
          emulatorHost: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
          dev: process.env.NODE_ENV === 'development',
        }),
      },
      // Photos, clips and icons of public/ (fixed names, no hash): Next.js
      // serves them with max-age=0, so every visit revalidates each file.
      // One day fresh, then a week served while revalidating — not
      // `immutable`, because a replaced file keeps its name.
      {
        source: '/:dir(images|videos|icons)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
  // src/proxy.js skips paths with a dot (files). Those that are no file
  // (/wp-login.php, /index.html, /foo.bar/reserver) would otherwise reach
  // app/[lang] with the first segment as a language: they go to the French
  // tree instead, where no page matches → real 404 (app/global-not-found.js).
  // afterFiles: public files and metadata routes (robots.txt, sitemap.xml,
  // llms.txt, favicon.ico) are served before this rule is checked.
  async rewrites() {
    return {
      afterFiles: [
        {
          source: '/:first([^/]*\\.[^/]*)/:rest*',
          destination: '/fr/:first/:rest*',
        },
      ],
    };
  },
  // The catalogue briefly lived at /prestations; /reserver is the single
  // booking entry now.
  async redirects() {
    return [
      { source: '/prestations', destination: '/reserver', permanent: true },
      {
        source: '/prestations/:serviceId',
        destination: '/reserver/:serviceId',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
