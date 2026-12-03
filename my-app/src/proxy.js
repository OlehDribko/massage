import { NextResponse } from 'next/server';

import { ADMIN_LOCALE_COOKIE, LOCALE_COOKIE, splitLocale } from '@/i18n/config';
import { LOCALE_HEADER, routeLocale } from '@/i18n/routing';

/*
 * Language of every page request (rules in src/i18n/routing.js). Files,
 * Next internals and metadata routes (robots.txt, sitemap.xml, llms.txt,
 * icons) are left out by the matcher.
 */
export function proxy(request) {
  const { nextUrl, headers, method } = request;
  const isPageLoad =
    method === 'GET' &&
    !headers.has('rsc') &&
    !headers.has('next-router-prefetch') &&
    (headers.get('accept') ?? '').includes('text/html');

  const decision = routeLocale(nextUrl.pathname, {
    cookies: {
      [LOCALE_COOKIE]: request.cookies.get(LOCALE_COOKIE)?.value,
      [ADMIN_LOCALE_COOKIE]: request.cookies.get(ADMIN_LOCALE_COOKIE)?.value,
    },
    isPageLoad,
  });

  if (decision.type === 'redirect') {
    const url = nextUrl.clone();
    url.pathname = decision.pathname;
    return NextResponse.redirect(url, decision.status);
  }
  // The language travels with the request for pages without a [lang]
  // param (the 404 document, app/global-not-found.js).
  const forwarded = new Headers(headers);
  forwarded.set(LOCALE_HEADER, splitLocale(nextUrl.pathname).locale);
  const init = { request: { headers: forwarded } };
  if (decision.type === 'next') return NextResponse.next(init);
  const url = nextUrl.clone();
  url.pathname = decision.pathname;
  return NextResponse.rewrite(url, init);
}

export const config = {
  matcher: ['/((?!_next|api|icon|apple-icon|.*\\..*).*)'],
};
