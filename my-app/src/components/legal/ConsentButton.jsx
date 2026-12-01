'use client';

import { openConsent } from '@/lib/consent';

/** « Gérer les cookies »: shows the cookie banner again. */
export default function ConsentButton({ className = '', children }) {
  return (
    <button type="button" onClick={openConsent} className={className}>
      {children}
    </button>
  );
}
