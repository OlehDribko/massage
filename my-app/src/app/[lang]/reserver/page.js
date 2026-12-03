import { Suspense } from 'react';

import BookingSteps from '@/components/booking/BookingSteps';
import CatalogBrowser from '@/components/booking/CatalogBrowser';
import CatalogSections from '@/components/booking/CatalogSections';
import Header from '@/components/layout/Header';
import Notice from '@/components/ui/Notice';
import PillButton from '@/components/ui/PillButton';
import { catalogSections } from '@/lib/booking/catalog';
import { CATEGORIES } from '@/content/services';
import { keepLastGoodPage, loadCatalog } from '@/lib/booking/loadCatalog';
import { rich } from '@/i18n/rich';
import { getT, setRequestLocale } from '@/i18n/server';
import { pageMetadata } from '@/lib/seo';

// The single booking entry of the site: choose a prestation here, then its
// duration and a time on /reserver/[serviceId]. Static page refreshed in
// the background every 2 minutes (ISR): prices follow the API (sales start
// and end on their own); slots and the final price are read live on
// /reserver/[serviceId] and checked again by the backend at booking.
export const revalidate = 120;

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getT(lang);
  return pageMetadata({
    title: t('Réserver un massage à Bordeaux'),
    description: t(
      'Prenez rendez-vous en ligne pour votre massage à Bordeaux, 23 rue Castéja : choisissez le soin et le créneau qui vous conviennent.'
    ),
    path: '/reserver',
    locale: lang,
  });
}

export default async function ReserverPage({ params }) {
  const { lang } = await params;
  setRequestLocale(lang);
  const t = getT();
  const result = await loadCatalog({ locale: lang, revalidate });
  keepLastGoodPage(result);
  const { catalog, error } = result;

  return (
    <>
      <Header variant="solid" />
      {/* Spacing of the designer mock-up « Choix du soin »: 48 / 80 px
          (24 / 16 px on a phone) around, 120 px below the list. */}
      <main className="px-page bg-secondary-50 flex-1 pt-6 pb-20 md:pt-12 md:pb-30">
        <div className="max-w-content mx-auto flex w-full flex-col">
          <BookingSteps current={1} />
          <header className="mt-7 mb-8 md:mt-10 md:mb-12">
            <h1 className="font-faustina md:text-h4 text-third-900 text-[2rem] leading-[1.12] font-normal">
              {rich(t('Réserver un massage <accent>à Bordeaux</accent>'), {
                accent: (chunks) => (
                  <span className="heading-accent">{chunks}</span>
                ),
              })}
            </h1>
            <p className="font-montserrat text-body-sm md:text-body mt-4 max-w-[620px] text-gray-800">
              {t(
                'Choisissez votre soin. Vous préciserez ensuite sa durée et l’horaire qui vous convient. Le règlement se fait sur place, au cabinet, 23 rue Castéja.'
              )}
            </p>
            <ul className="font-montserrat mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-800">
              <li className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="bg-primary-200 size-1.5 rounded-full"
                />
                {t('Confirmation immédiate')}
              </li>
              <li className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="bg-primary-200 size-1.5 rounded-full"
                />
                {t('Paiement au cabinet')}
              </li>
              <li className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="bg-primary-200 size-1.5 rounded-full"
                />
                {t('Annulation en ligne')}
              </li>
            </ul>
          </header>

          {catalog === null ? (
            <div className="flex flex-col gap-4">
              <Notice tone="error">
                {error?.kind === 'timeout'
                  ? t('Le service de réservation met trop de temps à répondre.')
                  : t(
                      'Les prestations ne peuvent pas être affichées pour le moment.'
                    )}{' '}
                {t('Réessayez dans quelques instants.')}
                {error?.requestId ? (
                  <span className="mt-1 block text-xs">
                    {t('Référence : {id}', { id: error.requestId })}
                  </span>
                ) : null}
              </Notice>
              <PillButton
                href="/reserver"
                variant="outline"
                tone="dark"
                className="self-start"
              >
                {t('Réessayer')}
              </PillButton>
            </div>
          ) : catalog.length === 0 ? (
            <Notice>
              {t('Aucune prestation n’est ouverte à la réservation.')}
            </Notice>
          ) : (
            // The chosen category is read from the URL: every section is the
            // fallback while the search params are not known (static render:
            // the HTML holds this full list once, the browser then filters).
            <Suspense
              fallback={
                <CatalogSections
                  sections={catalogSections(catalog, CATEGORIES)}
                />
              }
            >
              <CatalogBrowser catalog={catalog} />
            </Suspense>
          )}
        </div>
      </main>
    </>
  );
}
