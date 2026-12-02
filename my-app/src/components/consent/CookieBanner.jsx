'use client';

import { useEffect, useState } from 'react';

import { LEGAL_PATHS } from '@/content/legal/paths';
import { Link, useT } from '@/i18n/client';
import {
  OPTIONAL_SERVICES,
  onConsent,
  readConsent,
  saveConsent,
} from '@/lib/consent';

const BUTTON =
  'rounded-pill font-montserrat inline-flex h-11 flex-1 items-center justify-center border px-5 text-[14px] leading-normal font-medium tracking-[0.05em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex-none sm:min-w-[150px]';

/**
 * Cookie banner (no mock-up: in the style of the site). Bottom right on
 * desktop, full width at the bottom on phones; it never covers the whole
 * page and does not block it. Shown until a choice is made, and again from
 * « Gérer les cookies ». With no optional service it only informs (« OK »);
 * otherwise « Refuser » and « Accepter » look the same (CNIL).
 */
export default function CookieBanner() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const asks = OPTIONAL_SERVICES.length > 0;

  useEffect(() => {
    // After hydration: the stored choice lives in the browser only.
    const frame = requestAnimationFrame(() => setOpen(!readConsent()));
    const stop = onConsent({
      open: () => setOpen(true),
      change: () => setOpen(!readConsent()),
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);

  if (!open) return null;

  return (
    <section
      role="region"
      aria-label={t('Cookies')}
      className="bg-base-white font-montserrat fixed inset-x-0 bottom-0 z-40 border-t border-black/10 p-4 shadow-[0_-8px_32px_rgba(28,25,20,0.12)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-[440px] sm:rounded-2xl sm:border sm:p-6"
    >
      <p className="font-faustina text-secondary-900 text-[22px] leading-[1.2]">
        {t('Cookies')}
      </p>
      <p className="text-body-sm pt-2 tracking-[0.01em] text-gray-900">
        {asks
          ? t(
              'Nous utilisons des cookies nécessaires au fonctionnement du site. Avec votre accord, nous activons aussi : {services}. Vous pouvez changer d’avis à tout moment avec « Gérer les cookies » en bas de page.',
              {
                services: OPTIONAL_SERVICES.map((s) => t(s.label)).join(', '),
              }
            )
          : t(
              'Ce site n’utilise que des cookies nécessaires à son fonctionnement : la langue choisie et votre connexion. Aucun cookie publicitaire ni de statistiques.'
            )}{' '}
        <Link
          href={`${LEGAL_PATHS.privacy}#cookies`}
          className="text-secondary-900 hover:text-third-200 underline underline-offset-2"
        >
          {t('En savoir plus')}
        </Link>
      </p>
      <div className="flex gap-3 pt-4">
        {asks ? (
          <>
            <button
              type="button"
              onClick={() => saveConsent(false)}
              className={`${BUTTON} hover:border-third-200 hover:text-third-200 border-gray-900 text-gray-900 focus-visible:outline-gray-900`}
            >
              {t('Refuser')}
            </button>
            <button
              type="button"
              onClick={() => saveConsent(true)}
              className={`${BUTTON} hover:border-third-200 hover:text-third-200 border-gray-900 text-gray-900 focus-visible:outline-gray-900`}
            >
              {t('Accepter')}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => saveConsent(false)}
            className={`${BUTTON} bg-primary-200 text-on-gold focus-visible:outline-primary-200 border-transparent hover:border-[#f3bb78]`}
          >
            {t('J’ai compris')}
          </button>
        )}
      </div>
    </section>
  );
}
