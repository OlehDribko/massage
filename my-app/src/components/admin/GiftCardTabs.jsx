'use client';

import { Link, useT } from '@/i18n/client';

const TABS = [
  { key: 'envoyer', href: '/admin/cartes-cadeaux/envoyer' },
  { key: 'demandes', href: '/admin/cartes-cadeaux' },
];

/**
 * The two parts of « Cartes cadeaux » as a segmented switch (like the
 * filters of the offers list): sending a card, the site's requests.
 */
export default function GiftCardTabs({ current }) {
  const t = useT();
  const labels = {
    envoyer: t('Envoyer une carte'),
    demandes: t('Demandes du site'),
  };
  return (
    <nav
      aria-label={t('Cartes cadeaux')}
      className="font-montserrat flex w-full gap-1 rounded-full border border-black/7 bg-white p-1 sm:w-fit"
    >
      {TABS.map(({ key, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={current === key ? 'page' : undefined}
          className={`text-body-sm focus-visible:outline-third-200 flex h-10 flex-1 items-center justify-center rounded-full px-5 tracking-[0.01em] whitespace-nowrap focus-visible:outline-2 sm:flex-none ${
            current === key
              ? 'bg-secondary-900 text-white'
              : 'hover:text-third-200 text-gray-900'
          }`}
        >
          {labels[key]}
        </Link>
      ))}
    </nav>
  );
}
