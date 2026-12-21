'use client';

import { useAccountData } from '@/components/auth/useAccountData';
import { Link, useT } from '@/i18n/client';
import { listApiPath } from '@/lib/giftCards';

const TABS = [
  { key: 'envoyer', href: '/admin/cartes-cadeaux/envoyer' },
  { key: 'demandes', href: '/admin/cartes-cadeaux' },
];

/**
 * The two parts of « Cartes cadeaux » as pill tabs (Figma « Tabs », Theme
 * Light, 1137:1660): sending a card, the site's requests with the number
 * of new ones (« counter »). `enabled`: the admin is signed in (the count
 * is read then).
 */
export default function GiftCardTabs({ current, enabled = false }) {
  const t = useT();
  const { data } = useAccountData(
    enabled ? listApiPath({ status: 'new', page: 1 }, 1) : null,
    { enabled }
  );
  const fresh = data?.total ?? 0;
  const labels = {
    envoyer: t('Envoyer une carte'),
    demandes: t('Demandes du site'),
  };
  return (
    <nav aria-label={t('Cartes cadeaux')} className="flex flex-wrap gap-2">
      {TABS.map(({ key, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={current === key ? 'page' : undefined}
          className={`font-montserrat focus-visible:outline-third-200 flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium tracking-[0.01em] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${
            current === key
              ? 'bg-secondary-900 text-[#fdfdfd]'
              : 'border-secondary-200 hover:border-third-200 border text-gray-900'
          }`}
        >
          {labels[key]}
          {key === 'demandes' && fresh > 0 ? (
            <span
              aria-label={t('{n} nouvelle|{n} nouvelles', { n: fresh })}
              className="bg-third-200 flex size-4 min-w-4 items-center justify-center rounded-[9px] px-1 text-[0.625rem] leading-3 font-bold text-[#fdfdfd]"
            >
              {fresh}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
