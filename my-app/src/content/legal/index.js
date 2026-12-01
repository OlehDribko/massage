import { BUSINESS, LEGAL, SITE } from '@/config/site';
import { addressLine } from '@/lib/booking/calendar';

import * as en from './en';
import * as fr from './fr';
import * as ru from './ru';
import * as uk from './uk';

const BY_LOCALE = { fr, en, uk, ru };

export { LEGAL_PATHS } from './paths';

/**
 * The text of a legal page (`kind`: 'notice' | 'privacy') in `locale`,
 * with the owner details (config/site.js LEGAL); a missing one reads
 * « à compléter » in that language.
 */
export function legalPage(kind, locale, formatDate) {
  const text = BY_LOCALE[locale] ?? fr;
  const or = (value) => value ?? text.pending;
  const details = {
    name: SITE.name,
    owner: or(LEGAL.owner),
    status: or(LEGAL.status),
    siret: or(LEGAL.siret),
    vat: or(LEGAL.vat),
    publisher: or(LEGAL.publisher),
    address: `${addressLine(BUSINESS.address)}, France`,
    phone: BUSINESS.phone.display,
    email: BUSINESS.email,
    updated: formatDate(LEGAL.updated),
  };
  return text[kind](details);
}
