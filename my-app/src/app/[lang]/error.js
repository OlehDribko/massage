'use client';

import { useEffect } from 'react';

import PillButton from '@/components/ui/PillButton';
import { useT } from '@/i18n/client';

/*
 * Unexpected error while rendering a page: the 404 page's dark band inside
 * the site layout (footer and language kept). No header on purpose: this
 * boundary is loaded with every page, and the header would add ~7 KB of
 * JavaScript to all of them. `unstable_retry` renders the page again; the
 * details stay in the server log (error.digest).
 */
export default function PageError({ error, unstable_retry }) {
  const t = useT();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <title>{t('Une erreur est survenue')}</title>
      <main className="bg-secondary-900 px-page flex flex-1 flex-col pt-24 pb-24 lg:pt-40">
        <div className="max-w-content mx-auto flex w-full flex-col gap-6">
          <h1 className="text-section-title text-gray-50">
            {t('Une erreur est survenue')}
          </h1>
          <p className="font-montserrat max-w-xl text-[16px] leading-[1.5] text-gray-100">
            {t('La page n’a pas pu s’afficher.')}{' '}
            {t('Réessayez dans quelques instants.')}
          </p>
          <div className="sm:gap-actions-inline flex flex-col gap-4 sm:flex-row sm:items-center">
            <PillButton onClick={() => unstable_retry()}>
              {t('Réessayer')}
            </PillButton>
            <PillButton variant="text" href="/" tone="light">
              {t('Retour à l’accueil')}
            </PillButton>
          </div>
        </div>
      </main>
    </>
  );
}
