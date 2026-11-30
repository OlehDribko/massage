import { Suspense } from 'react';

import AccountPanel from '@/components/auth/AccountPanel';
import Header from '@/components/layout/Header';
import { getT, setRequestLocale } from '@/i18n/server';

// The profile is fetched in the browser for the signed-in user only — the
// server HTML contains no personal data.
export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getT(lang);
  return {
    title: t('Mon compte'),
  };
}

export default async function ComptePage({ params }) {
  setRequestLocale((await params).lang);
  const t = getT();
  return (
    <>
      <Header variant="solid" />
      {/* Figma « Мій профіль » (931:1630 / 931:2161): 772 px column, 96 px
          from the header (phone 48), 120 px above the footer. */}
      <main className="px-page flex-1 pt-12 pb-20 sm:pt-24 sm:pb-30">
        <div className="mx-auto flex w-full max-w-[772px] flex-col gap-5 sm:gap-10">
          <div className="flex items-center gap-6">
            <p className="font-montserrat text-label-sm font-medium whitespace-nowrap text-gray-800 uppercase">
              {t('Espace client')}
            </p>
            <span aria-hidden className="bg-third-200 h-px w-[120px] min-w-0" />
          </div>
          {/* Reads ?retour= (browser only). */}
          <Suspense
            fallback={
              <p className="font-montserrat text-body text-gray-800">
                {t('Chargement…')}
              </p>
            }
          >
            <AccountPanel />
          </Suspense>
        </div>
      </main>
    </>
  );
}
