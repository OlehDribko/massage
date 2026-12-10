/*
 * HTTP security headers of every response (next.config.mjs → headers()).
 * Set by the app itself, so they stay the same on any host (Vercel now,
 * Netlify later). Pure — tested in tests/seo/security-headers.test.mjs.
 *
 * The Content Security Policy is sent as Report-Only first: browsers report
 * what it would block (console; a report endpoint can be added later) and
 * block nothing. Switch to `Content-Security-Policy` once a few weeks of
 * real traffic — sign-in with Google included — show no violation.
 *
 * Why the policy allows what it allows:
 * - 'unsafe-inline' scripts: Next.js inlines the page data, and the account
 *   hint runs before the first paint (lib/auth/accountHint.js). Nonces
 *   would make every page dynamic and end the page cache (ISR).
 * - apis.google.com + the Firebase auth domain: Google sign-in
 *   (signInWithPopup) loads gapi and a hidden iframe from the auth domain.
 * - identitytoolkit / securetoken.googleapis.com: Firebase Auth REST calls.
 * - the booking API origin (NEXT_PUBLIC_API_BASE_URL).
 * - 'unsafe-inline' styles: GSAP and React set style attributes.
 */

const FIREBASE_AUTH_APIS = [
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
];

function origin(value) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Content Security Policy for this site. `authDomain` is the bare host
 * of NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ("project.firebaseapp.com").
 */
export function contentSecurityPolicy({
  apiBaseUrl,
  authDomain,
  emulatorHost,
  dev = false,
} = {}) {
  const api = origin(apiBaseUrl);
  const auth = authDomain ? `https://${authDomain}` : null;
  const emulator = dev && emulatorHost ? `http://${emulatorHost}` : null;
  const list = (...items) => items.filter(Boolean).join(' ');

  return [
    `default-src 'self'`,
    `script-src ${list(
      "'self'",
      "'unsafe-inline'",
      // React needs eval for its debugging tools in `next dev` only.
      dev && "'unsafe-eval'",
      'https://apis.google.com'
    )}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self' data:`,
    `media-src 'self'`,
    `connect-src ${list(
      "'self'",
      api,
      ...FIREBASE_AUTH_APIS,
      emulator,
      dev && 'ws:'
    )}`,
    `frame-src ${list("'self'", auth, 'https://apis.google.com')}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}

/**
 * Headers for `source: '/:path*'`. `indexable` false adds X-Robots-Tag:
 * noindex, which also covers what has no <meta> (llms.txt, images, files)
 * on previews and builds without a domain.
 */
export function securityHeaders({ indexable = false, ...csp } = {}) {
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // Clickjacking: no other site may frame these pages (account, admin).
    // The Firebase sign-in iframe lives on the auth domain, not here.
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Permissions-Policy',
      value:
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    },
    {
      key: 'Content-Security-Policy-Report-Only',
      value: contentSecurityPolicy(csp),
    },
    ...(indexable ? [] : [{ key: 'X-Robots-Tag', value: 'noindex' }]),
  ];
}
