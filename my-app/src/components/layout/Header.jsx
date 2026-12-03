'use client';

import { useEffect, useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Link, useT } from '@/i18n/client';
import { SITE } from '@/config/site';
import { isAdminPath, splitLocale } from '@/i18n/config';
import { msg } from '@/i18n/translate';

import { useHeaderAccount } from '@/components/auth/useHeaderAccount';
import AccountControl from '@/components/layout/AccountControl';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';
import MobileNav from '@/components/layout/MobileNav';
import MaskIcon from '@/components/ui/MaskIcon';
import NavLink from '@/components/ui/NavLink';
import PillButton from '@/components/ui/PillButton';

// Labels are French keys, translated at render (src/i18n).
const NAV_ITEMS = [
  { href: '/#about', label: msg('À propos de moi') },
  { href: '/#services', label: msg('Massages populaires') },
  { href: '/#approach', label: msg('Mon approche') },
  { href: '/#testimonials', label: msg('Avis') },
];

// The booking entry: first action of the menu (the hero and pages have
// their own « Prendre rendez-vous »).
const BOOKING_CTA = { href: '/reserver', label: msg('Prendre rendez-vous') };

// Each page picks its variant explicitly (no guessing from the background):
// - overlay: transparent over a dark hero, out of flow — the page itself
//   keeps its content clear of the header (hero/404 top padding);
// - solid: light pages, in normal flow, so content never slides under it.
const variants = {
  overlay: {
    header: 'absolute inset-x-0 top-0',
    text: 'text-on-dark',
    navTone: 'header',
  },
  solid: {
    header: 'relative border-b border-black/7 bg-background',
    text: 'text-third-900',
    navTone: 'headerSolid',
  },
};

// Hierarchy, left to right: logo · navigation (from 1440 px, where it fits
// next to the actions) · account (secondary outlined pill)
// · menu below 1440 px. Figma spacing: 40 px between links, 60 px before
// the account (no divider). No action button in the bar: the hero holds
// «Prendre rendez-vous» and «Offrir une carte cadeau»; the menu starts
// with the booking action. Mobile keeps the Figma bar: account | centred
// logo | language + menu, with 44 px targets. The language choice sits in
// the top right corner at every width (LanguageSwitcher).
//
// `account` comes from the shared session; the local preview passes sample
// states instead (null = no account element).
export default function Header({ variant = 'overlay', account: sample }) {
  const t = useT();
  // The administration has its own language choice (French / Ukrainian).
  const admin = isAdminPath(splitLocale(usePathname()).path);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const styles = variants[variant];
  const live = useHeaderAccount();
  const account = sample === undefined ? live : (sample ?? undefined);

  // Widening the window to the full navigation hides the burger: close it.
  useEffect(() => {
    if (!menuOpen) return undefined;

    const desktop = window.matchMedia('(min-width: 90rem)');
    const closeOnDesktop = (event) => {
      if (event.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [menuOpen]);

  return (
    <header className={`z-header px-page ${styles.header}`}>
      <div
        className={`font-montserrat max-w-content mx-auto grid grid-cols-[1fr_auto_1fr] items-center pt-10 pb-5 sm:flex sm:gap-3 sm:pb-6 lg:gap-4 ${styles.text}`}
      >
        <Link
          href="/"
          className="col-start-2 row-start-1 flex justify-self-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current sm:mr-auto"
        >
          <MaskIcon
            src="/massage.svg"
            label={SITE.name}
            className="aspect-[207/45] h-7 sm:h-[38px] xl:h-[44px]"
          />
        </Link>

        <nav
          aria-label={t('Navigation principale')}
          className="hidden min-[90rem]:block"
        >
          <ul className="flex items-center gap-10">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  tone={styles.navTone}
                  className="whitespace-nowrap"
                >
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {account ? (
          <div className="col-start-1 row-start-1 justify-self-start min-[90rem]:ml-11">
            <AccountControl account={account} variant={variant} />
          </div>
        ) : null}

        <div className="col-start-3 row-start-1 flex items-center justify-self-end sm:gap-1 lg:gap-2">
          <LanguageSwitcher
            variant={variant}
            scope={admin ? 'admin' : 'site'}
          />
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={t('Ouvrir le menu')}
            className="flex size-11 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-reduce:transition-none min-[90rem]:hidden"
          >
            <MaskIcon src="/icons/menu.svg" className="size-10" />
          </button>
        </div>
      </div>

      <MobileNav
        id={menuId}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={NAV_ITEMS.map((item) => ({ ...item, label: t(item.label) }))}
        cta={{ ...BOOKING_CTA, label: t(BOOKING_CTA.label) }}
        account={account}
      />
    </header>
  );
}
