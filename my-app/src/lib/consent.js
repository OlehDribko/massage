/*
 * Cookie consent (CNIL guidelines, 2020). The site only uses necessary
 * cookies today, so the banner just informs; OPTIONAL_SERVICES lists what
 * needs consent (a map, payments, statistics…) once added, and then the
 * banner asks « Refuser » / « Accepter » with equal weight.
 *
 * The choice is kept in localStorage: an acceptance for 13 months, a
 * refusal (or the plain « OK » of the information banner) for 6 months,
 * after which the banner shows again. Bump CONSENT_VERSION when the list
 * of optional services changes, so everyone is asked again.
 */

export const CONSENT_KEY = 'cookie-consent';
export const CONSENT_VERSION = 1;
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const ACCEPT_MS = 13 * MONTH_MS;
const REFUSE_MS = 6 * MONTH_MS;

/** Services that need consent (none yet): [{ id, label }]. */
export const OPTIONAL_SERVICES = [];

const OPEN_EVENT = 'consent:open';
const CHANGE_EVENT = 'consent:change';

/**
 * The stored choice still in force, or null: { optional: boolean, at }.
 * `now` and `raw` for tests.
 */
export function parseConsent(raw, now = Date.now()) {
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== CONSENT_VERSION) return null;
    const at = Date.parse(value.at);
    if (!Number.isFinite(at)) return null;
    const life = value.optional ? ACCEPT_MS : REFUSE_MS;
    if (now - at > life) return null;
    return { optional: Boolean(value.optional), at: value.at };
  } catch {
    return null;
  }
}

export function readConsent() {
  try {
    return parseConsent(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

/** Records the choice (`optional`: accepted the optional services). */
export function saveConsent(optional) {
  const value = {
    version: CONSENT_VERSION,
    optional: Boolean(optional),
    at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    // Private mode without storage: the choice holds for this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** « Gérer les cookies » (footer, privacy policy): shows the banner again. */
export function openConsent() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsent(listener) {
  window.addEventListener(OPEN_EVENT, listener.open);
  window.addEventListener(CHANGE_EVENT, listener.change);
  window.addEventListener('storage', listener.change);
  return () => {
    window.removeEventListener(OPEN_EVENT, listener.open);
    window.removeEventListener(CHANGE_EVENT, listener.change);
    window.removeEventListener('storage', listener.change);
  };
}
