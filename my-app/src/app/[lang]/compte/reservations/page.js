import { Suspense } from 'react';

import MyBookings from '@/components/account/MyBookings';
import Header from '@/components/layout/Header';
import { getT, setRequestLocale } from '@/i18n/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getT(lang);
  return {
    title: t('Mes réservations'),
  };
}

export default async function ReservationsPage({ params }) {
  setRequestLocale((await params).lang);
  const t = getT();
  return (
    <>
      <Header variant="solid" />
      {/* Figma « Мої записи » (949:2915 / 949:3098): 904 px column on
          secondary-50, 96 px from the header (phone 48), 120 px above the
          footer. */}
      <main className="px-page bg-secondary-50 flex-1 pt-12 pb-20 sm:pt-24 sm:pb-30">
        <div className="mx-auto flex w-full max-w-[904px] flex-col gap-5 sm:gap-10">
          <div className="flex items-center gap-6">
            <p className="font-montserrat text-label-sm font-medium whitespace-nowrap text-gray-800 uppercase">
              {t('Espace client')}
            </p>
            <span aria-hidden className="bg-third-200 h-px w-[120px] min-w-0" />
          </div>
          {/* Reads ?rdv= (browser only). */}
          <Suspense
            fallback={
              <p className="font-montserrat text-body text-gray-800">
                {t('Chargement…')}
              </p>
            }
          >
            <MyBookings />
          </Suspense>
        </div>
      </main>
    </>
  );
}
