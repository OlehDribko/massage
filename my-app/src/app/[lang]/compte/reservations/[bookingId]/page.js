import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import BookingSuccess from '@/components/booking/BookingSuccess';
import Header from '@/components/layout/Header';
import { localizePath } from '@/i18n/config';
import { getT, setRequestLocale } from '@/i18n/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getT(lang);
  return {
    title: t('Rendez-vous confirmé'),
  };
}

// One booking opens inside « Мої записи » (designer mock-up 949:2914): this
// page is only the confirmation right after booking (?confirmee=1,
// « Бронювання — успіх » 976:4709); any other link opens the list on that
// booking.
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
      {/* Figma 977:4739 / 977:4874: 904 px column on secondary-50, 72 px
          from the header (phone 36), 120 px above the footer (phone 72). */}
      <main className="px-page bg-secondary-50 flex-1 pt-9 pb-18 sm:pt-18 sm:pb-30">
        <div className="mx-auto flex w-full max-w-[904px] flex-col">
          <div className="flex items-center gap-6">
            <p className="font-montserrat text-label-sm font-medium whitespace-nowrap text-gray-800 uppercase">
              {t('Espace client')}
            </p>
            <span aria-hidden className="bg-third-200 h-px w-[120px] min-w-0" />
          </div>
          <Suspense
            fallback={
              <p className="font-montserrat text-body pt-6 text-gray-800">
                {t('Chargement…')}
              </p>
            }
          >
            <BookingSuccess bookingId={bookingId} />
          </Suspense>
        </div>
      </main>
    </>
  );
}
