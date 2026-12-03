import { headers } from 'next/headers';

import './globals.css';
import { bodyClassName } from './fonts';
import AuthProvider from '@/components/auth/AuthProvider';
import CookieBanner from '@/components/consent/CookieBanner';
import Footer from '@/components/layout/Footer';
import NotFoundView from '@/components/layout/NotFoundView';
import { I18nProvider } from '@/i18n/client';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/config';
import { getMessages } from '@/i18n/messages';
import { setRequestLocale } from '@/i18n/server';
import { LOCALE_HEADER } from '@/i18n/routing';
import { ACCOUNT_HINT_SCRIPT } from '@/lib/auth/accountHint';

/*
 * 404 for every URL without a page (/nonexistent-page, /en/nonexistent-page,
 * /wp-login.php, …): a full document, rendered on the server with its text
 * and <html lang>, status 404 and noindex (Next.js), no canonical. The root
 * layout lives under [lang], so this file replaces it here
 * (experimental.globalNotFound in next.config.mjs). The language comes from
 * src/proxy.js; paths the proxy skips (with a dot) are French.
 */
export default async function GlobalNotFound() {
  const value = (await headers()).get(LOCALE_HEADER);
  const lang = isLocale(value) ? value : DEFAULT_LOCALE;
  setRequestLocale(lang);

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCOUNT_HINT_SCRIPT }} />
      </head>
      <body className={bodyClassName(lang)}>
        <I18nProvider locale={lang} messages={getMessages(lang)}>
          <AuthProvider>
            <div className="flex flex-1 flex-col">
              <NotFoundView />
            </div>
            <Footer />
            <CookieBanner />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
