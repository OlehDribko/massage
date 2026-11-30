import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import ClientBookingDetail from '@/components/booking/ClientBookingDetail';
import Header from '@/components/layout/Header';
import SectionEyebrow from '@/components/ui/SectionEyebrow';
import { localizePath } from '@/i18n/config';
import { getT, setRequestLocale } from '@/i18n/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getT(lang);
  return {
    title: t('Mon rendez-vous'),
  };
}

// One booking now opens inside « Мої записи » (designer mock-up 949:2914):
// this page only stays for the confirmation right after booking
// (?confirmee=1); any other link opens the list on that booking.
export default async function ReservationPage({ params, searchParams }) {
  const { lang, bookingId } = await params;
  const { confirmee } = await searchParams;
  if (confirmee !== '1') {
    redirect(
      localizePath(
        lang,
        `/compte/reservations?rdv=${encodeURIComponent(bookingId)}`
      )
    );
  }
  setRequestLocale(lang);
  const t = getT();

  return (
    <>
      <Header variant="solid" />
      <main className="px-page bg-secondary-50 flex-1 py-12 sm:py-20">
        <div className="mx-auto flex w-full max-w-[64rem] flex-col gap-8">
          <SectionEyebrow>{t('Espace client')}</SectionEyebrow>
          {/* Reads ?confirmee= (browser only). */}
          <Suspense
            fallback={
              <p className="font-montserrat text-body text-gray-800">
                {t('Chargement…')}
              </p>
            }
          >
            <ClientBookingDetail bookingId={bookingId} />
          </Suspense>
        </div>
      </main>
    </>
  );
}
