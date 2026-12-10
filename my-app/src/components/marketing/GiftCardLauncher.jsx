'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Same anchor as GiftCardDrawer (kept here so this file does not import it).
const GIFT_CARD_HASH = '#carte-cadeau';

// The drawer (form, catalogue, gift-card rules) is downloaded only when a
// visitor asks for it, not with every page.
const GiftCardDrawer = dynamic(
  () => import('@/components/marketing/GiftCardDrawer'),
  { ssr: false }
);

/**
 * Waits for the first request of the gift-card panel — a click on a link
 * to #carte-cadeau or that hash in the address — then mounts the drawer
 * open. From then on the drawer handles its own links and hash.
 */
export default function GiftCardLauncher() {
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (requested) return undefined;
    const onClick = (event) => {
      const link = event.target.closest?.('a[href$="#carte-cadeau"]');
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      setRequested(true);
    };
    const check = () => {
      if (window.location.hash === GIFT_CARD_HASH) setRequested(true);
    };
    const frame = requestAnimationFrame(check);
    document.addEventListener('click', onClick, true);
    window.addEventListener('hashchange', check);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('hashchange', check);
    };
  }, [requested]);

  return requested ? <GiftCardDrawer defaultOpen /> : null;
}
