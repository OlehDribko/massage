/*
 * Newsletter consent (Massage-backend docs/auth-and-profiles.md, «Модель
 * маркетингової згоди»). The text shown next to every opt-in and its
 * version go together: the API stores the version with the consent and
 * refuses an outdated one (409 CONSENT_TEXT_OUTDATED). Changing the wording
 * = a new version here AND in the backend (MARKETING_CONSENT_TEXT_VERSION).
 *
 * Version 2026-11-30.fr.1: the wording of the design (Massage-backend
 * docs/auth-and-profiles.md, «Версії тексту згоди»).
 */
export const MARKETING_CONSENT = {
  version: '2026-11-30.fr.1',
  text: 'Nous vous enverrons nos actualités et nos offres par e-mail. Désinscription possible à tout moment.',
};
