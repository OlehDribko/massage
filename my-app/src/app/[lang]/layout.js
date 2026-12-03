import { ViewTransition } from 'react';

import { notFound } from 'next/navigation';

import '../globals.css';
import { bodyClassName } from '../fonts';
import AuthProvider from '@/components/auth/AuthProvider';
import CookieBanner from '@/components/consent/CookieBanner';
import GiftCardLauncher from '@/components/marketing/GiftCardLauncher';
import OptInNotice from '@/components/marketing/OptInNotice';
import Footer from '@/components/layout/Footer';
import { IS_INDEXABLE, SITE, SITE_URL } from '@/config/site';
import { I18nProvider } from '@/i18n/client';
import { LOCALES, isLocale } from '@/i18n/config';
import { getMessages } from '@/i18n/messages';
import { getT, setRequestLocale } from '@/i18n/server';
import { ACCOUNT_HINT_SCRIPT } from '@/lib/auth/accountHint';
import { rootOpenGraph } from '@/lib/seo';

// One static tree per language. src/proxy.js serves unprefixed paths as
// French, and next.config.mjs sends paths with a dot (/wp-login.php) to the
// French tree; any other first segment is no language → 404 below.
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }) {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getT(lang);
  return {
    ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
    title: {
      default: SITE.name,
      template: `%s | ${SITE.name}`,
    },
    description: t(SITE.description),
    applicationName: SITE.name,
    openGraph: rootOpenGraph(lang),
    twitter: { card: 'summary_large_image' },
    // Preview/test builds and builds without a confirmed domain stay out of the index.
    ...(!IS_INDEXABLE && { robots: { index: false, follow: false } }),
  };
}

export default async function RootLayout({ children, params }) {
  // Safety net: a real 404, never the home page under an unknown segment.
  // `dynamicParams = false` is not used here: it would be inherited by the
  // pages below with ids (/reserver/[serviceId], …).
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  setRequestLocale(lang);

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        {/* Sets <html data-account> before the first paint, so the header
            shows the right account label at once (lib/auth/accountHint.js).
            A plain blocking script on purpose: next/script queues inline
            code until the JS bundle runs, i.e. after the first paint. React
            warns about it in development only. */}
        <script dangerouslySetInnerHTML={{ __html: ACCOUNT_HINT_SCRIPT }} />
      </head>
      <body className={bodyClassName(lang)}>
        <I18nProvider locale={lang} messages={getMessages(lang)}>
          {/* Header is rendered by each page: it picks its variant explicitly. */}
          {/* Client boundary for the session only: pages stay server-rendered. */}
          <AuthProvider>
            {/* Motion (test): page changes cross-fade (globals.css, .page). */}
            <ViewTransition default="page">
              <div className="flex flex-1 flex-col">{children}</div>
            </ViewTransition>
            <Footer />
            <OptInNotice />
            <GiftCardLauncher />
            <CookieBanner />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
