'use client';

import { LEGAL_PATHS } from '@/content/legal/paths';
import { Link, useT } from '@/i18n/client';

/**
 * The short RGPD notice under a form that collects data (art. 13): what
 * for, and the link to the privacy policy. `onDark` for the gift card
 * panel.
 */
export default function PrivacyNote({ children, onDark = false, onLeave }) {
  const t = useT();
  return (
    <p
      className={`font-montserrat text-xs leading-normal tracking-[0.01em] ${onDark ? 'text-gray-200' : 'text-gray-800'}`}
    >
      {children}{' '}
      <Link
        href={LEGAL_PATHS.privacy}
        onClick={onLeave}
        className={`underline underline-offset-2 ${onDark ? 'hover:text-primary-200' : 'hover:text-third-200'}`}
      >
        {t('Politique de confidentialité')}
      </Link>
    </p>
  );
}
