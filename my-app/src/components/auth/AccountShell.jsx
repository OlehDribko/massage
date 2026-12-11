'use client';

import { Link, useT } from '@/i18n/client';
import { msg } from '@/i18n/translate';

import { useAuthSession } from '@/components/auth/AuthProvider';
import Notice from '@/components/ui/Notice';
import PillButton from '@/components/ui/PillButton';
import { AUTH_ROUTES } from '@/config/auth';

const TABS = [
  { key: 'profil', href: '/compte', label: msg('Mon profil') },
  {
    key: 'reservations',
    href: '/compte/reservations',
    label: msg('Mes réservations'),
  },
];

export function AccountNav({ current, isAdmin }) {
  const t = useT();
  // The admin cannot book for themselves: no « Mes réservations » (as in
  // the header menus), « Administration » instead.
  const tabs = isAdmin
    ? [
        ...TABS.filter((tab) => tab.key !== 'reservations'),
        { key: 'admin', href: '/admin', label: msg('Administration') },
      ]
    : TABS;
  return (
    // Figma « Tab / Underline » (929:1572): 16 px, 48 px high, 28 px
    // apart; the active one 600 secondary-900 with a 2 px third-200 line;
    // under the group a line/control rule.
    <nav aria-label={t('Espace client')}>
      <ul className="font-montserrat flex flex-wrap gap-x-7 border-b border-black/12">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              href={tab.href}
              aria-current={current === tab.key ? 'page' : undefined}
              className={`focus-visible:outline-third-200 text-body -mb-px flex h-12 items-center border-b-2 tracking-[0.01em] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 motion-reduce:transition-none ${
                current === tab.key
                  ? 'border-third-200 text-secondary-900 font-semibold'
                  : 'hover:text-third-200 border-transparent text-gray-800'
              }`}
            >
              {t(tab.label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Gate of the private client pages. Renders `children` only for a permanent
 * account (member/admin); otherwise the matching state, never private data.
 * `children` is a function of the session so pages read the shared state.
 */
export default function AccountShell({
  title,
  current,
  returnTo,
  action,
  children,
}) {
  const t = useT();
  const auth = useAuthSession();
  const { enabled, controller, status } = auth;

  let content;
  if (!enabled) {
    content = (
      <Notice>{t('L’espace client n’est pas encore disponible.')}</Notice>
    );
  } else if (status === 'loading') {
    content = (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement de votre compte…')}
      </p>
    );
  } else if (status === 'unavailable') {
    content = (
      <div className="flex flex-col gap-4">
        <Notice tone="error">
          {t('Le service de connexion est momentanément indisponible.')}
        </Notice>
        <PillButton
          variant="outline"
          tone="dark"
          onClick={() => controller.retry()}
          className="self-start"
        >
          {t('Réessayer')}
        </PillButton>
      </div>
    );
  } else if (status === 'guest') {
    content = (
      <div className="flex flex-col gap-6">
        <p className="font-montserrat text-body text-gray-800">
          {t('Connectez-vous pour accéder à votre compte.')}
        </p>
        <PillButton
          href={`${AUTH_ROUTES.signIn}?retour=${encodeURIComponent(returnTo ?? AUTH_ROUTES.account)}`}
          className="self-start"
        >
          {t('Se connecter')}
        </PillButton>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-7 sm:gap-10">
      {/* `title={null}`: the page renders its own h1 (e.g. confirmation). */}
      {title || content ? (
        // `action`: a button beside the title (« Записатися на послугу »),
        // under it on a phone and a tablet (one row from lg, 1024 px).
        <div
          className={`flex flex-col gap-5 ${
            action
              ? 'items-start lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:pb-2'
              : 'sm:flex-row sm:items-end sm:justify-between sm:gap-6'
          }`}
        >
          <h1 className="font-faustina text-secondary-900 text-[2.75rem] leading-[1.08] font-normal tracking-[-0.01em] sm:text-[3.375rem] xl:text-[4rem]">
            {title ?? t('Mon compte')}
          </h1>
          {action && !content ? action : null}
        </div>
      ) : null}
      {content ?? (
        <>
          {current ? (
            <AccountNav current={current} isAdmin={status === 'admin'} />
          ) : null}
          {children(auth)}
        </>
      )}
    </section>
  );
}
