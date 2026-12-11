/*
 * Single source of truth for site-wide data: domain, indexing, practice
 * details. Used by metadata, sitemap.xml, robots.txt, JSON-LD and the footer.
 *
 * Only put CONFIRMED facts here — everything below is rendered publicly and
 * mirrored in structured data.
 */

import { resolveSiteConfig } from './siteEnv.mjs';

export { APP_ENVS, resolveSiteConfig } from './siteEnv.mjs';

const config = resolveSiteConfig(
  {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    APP_ENV: process.env.APP_ENV,
    SITE_INDEXABLE: process.env.SITE_INDEXABLE,
  },
  (message) => {
    if (process.env.NODE_ENV === 'production') console.warn(message);
  }
);

/** Public origin (no trailing slash), or null while there is no domain. */
export const SITE_URL = config.siteUrl;

/** Deployment environment (APP_ENV). */
export const APP_ENV = config.appEnv;

/** True only for an explicitly indexable production build with a domain. */
export const IS_INDEXABLE = config.indexable;

export const SITE = {
  name: 'Massage by Stefania Ben',
  language: 'fr',
  ogLocale: 'fr_FR',
  description:
    'Cabinet de massage à Bordeaux : massages bien-être dans un cadre calme et confidentiel. Réservation en ligne.',
  // 1200×630 crop of the hero photo (public/images/hero-br.jpg): the size
  // social networks and messengers expect for a large preview.
  ogImage: {
    url: '/images/og-image.jpg',
    width: 1200,
    height: 630,
    alt: 'Massage du dos dans un cabinet de massage à Bordeaux',
  },
};

/**
 * Public, indexable pages. Add a route here only when it exists, is meant to
 * be indexed and has its own canonical URL.
 */
export const INDEXABLE_ROUTES = ['/', '/reserver'];

/**
 * Owner details for the legal notice (Mentions légales, LCEN art. 6), from
 * the URSSAF affiliation notice (registered name, SIRET) and the owner.
 * null = not given yet: the page shows « à compléter ».
 * The address shown is the practice (BUSINESS.address), not the registered
 * home address.
 */
export const LEGAL = {
  // Legal name; « Ben » is the name used in the brand. Since 2022 an
  // individual entrepreneur shows « EI » next to the name.
  owner: 'Stefaniya Procak (nom d’usage Ben), EI',
  status: 'Entrepreneur individuel (micro-entrepreneur)',
  siret: '954 001 756 00012',
  // Micro-entrepreneur under the VAT exemption (franchise en base).
  vat: 'TVA non applicable, art. 293 B du CGI',
  publisher: 'Stefaniya Procak',
  updated: '2026-12-11',
};

// Practice details as shown in the footer.
// TODO: confirm spelling of the name (Stefania / Stefaniia / Stefaniya) and the
// opening hours with the practitioner before release.
export const BUSINESS = {
  phone: { display: '+33 7 80 15 46 98', e164: '+33780154698' },
  email: 'benstefania02@gmail.com',
  address: {
    street: '23 rue Castéja',
    postalCode: '33000',
    city: 'Bordeaux',
    region: 'Nouvelle-Aquitaine',
    country: 'FR',
  },
  openingHours: {
    // false until the practitioner confirms them: shown in the footer as
    // before, but kept out of structured data (lib/seo.js), where search
    // engines would publish them as the official hours.
    confirmed: false,
    display: 'Mar – Dim, 10h – 19h',
    days: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '10:00',
    closes: '19:00',
  },
  bookingUrl: process.env.NEXT_PUBLIC_PLANITY_BOOKING_URL || null,
  // Public profiles (footer icons, structured data `sameAs`).
  socials: {
    instagram: 'https://www.instagram.com/sb_stefania_/',
    facebook: 'https://www.facebook.com/share/1FuYM8u41x/',
    planity: 'https://www.planity.com/stefania-33000-bordeaux',
  },
};
