/*
 * Seasonal offers of the administration («Offres de saison»).
 * Massage-backend docs/frontend-handoff.md «Сезонні акції»:
 *
 * - a sale is a lower price of ONE service (one duration) for a period of
 *   studio dates, both included: `startsOn` from 00:00, `endsOn` until
 *   24:00 (Europe/Paris). There is no sale name: the site shows the fixed
 *   label « Offre de saison »;
 * - a booking keeps the price it was made at: creating, cancelling or
 *   deleting a sale never changes existing bookings;
 * - one sale per service at any moment (409 SALE_OVERLAP): the admin
 *   cancels the running one first;
 * - status « scheduled » can be deleted, « active » only cancelled (ended
 *   now, after a confirmation), « finished » is read only;
 * - the start is today or later, the end not before the start, the price
 *   0 < sale < regular in whole cents. The checks below are hints; the
 *   server decides.
 *
 * Categories come from the editorial layer (content/services.js): « −15 %
 * for a category » is computed here and sent as one price per service.
 *
 * Pure, relative imports only — tested with `node --test`.
 */

import { frenchT, msg } from '../../i18n/translate.js';

import { bookingErrorMessage } from '../booking/labels.js';

export const ADMIN_SERVICES_PATH = '/api/admin/services';
export const SALES_PATH = '/api/admin/service-sales';
export const SALE_ROUTE = `${SALES_PATH}/{saleId}`;
export const salePath = (id) => `${SALES_PATH}/${encodeURIComponent(id)}`;
export const SALE_END_ROUTE = `${SALE_ROUTE}/end`;
export const saleEndPath = (id) => `${salePath(id)}/end`;

/** Default of the category discount field (owner, 2026-12-01). */
export const DEFAULT_PERCENT = 15;

export const SALE_STATUSES = {
  active: { label: msg('Active'), tone: 'accent' },
  scheduled: { label: msg('Programmée'), tone: 'muted' },
  finished: { label: msg('Terminée'), tone: 'muted' },
};

/**
 * Regular price minus `percent`, rounded to the whole euro; null when the
 * result is not a valid sale price (0 or not below the regular one).
 */
export function discountedCents(regularCents, percent) {
  const rate = Number(percent);
  if (!Number.isFinite(rate) || rate <= 0 || rate >= 100) return null;
  const cents = Math.round((regularCents * (100 - rate)) / 100 / 100) * 100;
  return cents > 0 && cents < regularCents ? cents : null;
}

/** "45", "45,5", "45.50", "45 €" → cents (integer) or null. */
export function eurosToCents(text) {
  const clean = String(text ?? '')
    .replace(/\s|€/g, '')
    .replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** 4500 → "45.00"; 4550 → "45.50" (the value of a price field). */
export function centsToInput(cents) {
  if (!Number.isInteger(cents)) return '';
  const euros = Math.floor(cents / 100);
  return `${euros}.${String(cents % 100).padStart(2, '0')}`;
}

/** Two periods of studio dates (both bounds included) share a day. */
export const periodsOverlap = (a, b) =>
  a.startsOn <= b.endsOn && b.startsOn <= a.endsOn;

/**
 * The sale of `service` that stops a new one on these dates (not finished
 * and overlapping), or null. Without dates: none can be told yet.
 */
export function blockingSale(service, startsOn, endsOn) {
  if (!startsOn) return null;
  const period = {
    startsOn,
    endsOn: endsOn && endsOn >= startsOn ? endsOn : startsOn,
  };
  return (
    (service?.sales ?? []).find(
      (sale) => sale.status !== 'finished' && periodsOverlap(sale, period)
    ) ?? null
  );
}

const byStart = (a, b) =>
  a.sale.startsOn < b.sale.startsOn
    ? -1
    : a.sale.startsOn > b.sale.startsOn
      ? 1
      : a.service.name.localeCompare(b.service.name, 'fr') ||
        a.service.durationMinutes - b.service.durationMinutes;

/** Running and planned sales `{ sale, service }`: running first, by start. */
export function currentSales(services) {
  const rows = (services ?? []).flatMap((service) =>
    (service.sales ?? [])
      .filter((sale) => sale.status !== 'finished')
      .map((sale) => ({ sale, service }))
  );
  return [
    ...rows.filter((row) => row.sale.status === 'active').sort(byStart),
    ...rows.filter((row) => row.sale.status !== 'active').sort(byStart),
  ];
}

/** Finished sales, the most recent end first, at most `limit`. */
export function finishedSales(services, limit = 20) {
  return (services ?? [])
    .flatMap((service) =>
      (service.sales ?? [])
        .filter((sale) => sale.status === 'finished')
        .map((sale) => ({ sale, service }))
    )
    .sort((a, b) => (a.sale.endsAt < b.sale.endsAt ? 1 : -1))
    .slice(0, limit);
}

/* --- New sale form ---------------------------------------------------------- */

/**
 * `{ startsOn, endsOn, percents, rows }`; `rows[serviceId] = { on, price }`
 * (price: the text of the field, in euros); `percents[categoryKey]`: the
 * text of the category's discount field.
 */
export function newSaleForm(today) {
  return { startsOn: today, endsOn: '', percents: {}, rows: {} };
}

/** Selected rows, in the order of `services`. */
export function selectedServices(form, services) {
  return (services ?? []).filter((service) => form.rows[service.id]?.on);
}

/**
 * « Discount on the whole category »: every service of the list that is
 * free on these dates is selected with its price minus `percent`; the
 * others are left as they are.
 */
export function applyPercent(form, services, percent) {
  const rows = { ...form.rows };
  for (const service of services) {
    if (blockingSale(service, form.startsOn, form.endsOn)) continue;
    const cents = discountedCents(
      service.priceCents,
      String(percent).replace(',', '.')
    );
    if (cents === null) continue;
    rows[service.id] = { on: true, price: centsToInput(cents) };
  }
  return { ...form, rows };
}

/**
 * Hints before sending: `{ startsOn?, endsOn?, rows: {id: text},
 * form? }` (French keys through `t`). `services`: the admin list.
 */
export function validateSaleForm(form, services, today, t = frenchT) {
  const errors = { rows: {} };
  if (!form.startsOn) errors.startsOn = t('Choisissez la date de début.');
  else if (form.startsOn < today)
    errors.startsOn = t('La date de début ne peut pas être passée.');
  if (!form.endsOn) errors.endsOn = t('Choisissez la date de fin.');
  else if (form.startsOn && form.endsOn < form.startsOn)
    errors.endsOn = t('La date de fin doit suivre la date de début.');

  const chosen = selectedServices(form, services);
  if (!chosen.length) errors.form = t('Sélectionnez au moins une prestation.');
  for (const service of chosen) {
    const message = rowError(service, form, t);
    if (message) errors.rows[service.id] = message;
  }
  return errors;
}

function rowError(service, form, t) {
  if (blockingSale(service, form.startsOn, form.endsOn)) {
    return t('Une offre existe déjà sur ces dates : annulez-la d’abord.');
  }
  const cents = eurosToCents(form.rows[service.id]?.price);
  if (cents === null || cents <= 0) return t('Indiquez le prix de l’offre.');
  if (cents >= service.priceCents)
    return t('Le prix de l’offre doit être inférieur au prix habituel.');
  return null;
}

export const hasErrors = (errors) =>
  Boolean(
    errors.startsOn ||
    errors.endsOn ||
    errors.form ||
    Object.keys(errors.rows ?? {}).length
  );

/** POST body: `{ startsOn, endsOn, items: [{ serviceId, salePriceCents }] }`. */
export function createSalesBody(form, services) {
  return {
    startsOn: form.startsOn,
    endsOn: form.endsOn,
    items: selectedServices(form, services).map((service) => ({
      serviceId: service.id,
      salePriceCents: eurosToCents(form.rows[service.id].price),
    })),
  };
}

/* --- Server errors ---------------------------------------------------------- */

const ROW_MESSAGES = {
  serviceId: msg('Cette prestation n’est plus proposée.'),
  salePriceCents: msg(
    'Prix refusé : il doit être supérieur à 0 et inférieur au prix habituel.'
  ),
};
const FIELD_MESSAGES = {
  startsOn: msg('Date de début refusée : aujourd’hui ou plus tard.'),
  endsOn: msg('Date de fin refusée : pas avant la date de début.'),
};

/**
 * Errors of a refused batch, by place: 400 VALIDATION_FAILED fields
 * (["items", i, …], ["startsOn"], ["endsOn"]) and 409 SALE_OVERLAP
 * conflicts (`itemIndex`). `items`: the body that was sent;
 * `formatDate`: studio date → text.
 */
export function saleErrorsFrom(
  error,
  items,
  t = frenchT,
  formatDate = (date) => date
) {
  const errors = { rows: {} };
  const idAt = (index) => items?.[index]?.serviceId;
  if (error?.code === 'VALIDATION_FAILED') {
    for (const entry of error.details?.errors ?? []) {
      const field = [].concat(entry?.field ?? []);
      if (field[0] === 'items' && idAt(field[1])) {
        errors.rows[idAt(field[1])] = t(
          ROW_MESSAGES[field[2]] ?? ROW_MESSAGES.salePriceCents
        );
      } else if (FIELD_MESSAGES[field[0]]) {
        errors[field[0]] = t(FIELD_MESSAGES[field[0]]);
      }
    }
  }
  if (error?.code === 'SALE_OVERLAP') {
    for (const conflict of error.details?.saleConflicts ?? []) {
      const id = idAt(conflict?.itemIndex) ?? conflict?.serviceId;
      if (id) {
        errors.rows[id] = t(
          'Une offre existe déjà du {start} au {end} : annulez-la d’abord.',
          {
            start: conflict.sale?.startsOn
              ? formatDate(conflict.sale.startsOn)
              : '',
            end: conflict.sale?.endsOn ? formatDate(conflict.sale.endsOn) : '',
          }
        );
      }
    }
  }
  return errors;
}

/**
 * 409 SALE_OVERLAP: the sales that stop the batch, one per service:
 * `[{ serviceId, serviceName, startsOn, endsOn }]` (empty for any other
 * error). Lets the form name each service and the dates of its offer.
 */
export function overlapConflicts(error) {
  if (error?.code !== 'SALE_OVERLAP') return [];
  const seen = new Set();
  const list = [];
  for (const conflict of error.details?.saleConflicts ?? []) {
    const key = conflict?.serviceId ?? conflict?.sale?.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push({
      serviceId: conflict.serviceId ?? null,
      serviceName: conflict.serviceName ?? '',
      startsOn: conflict.sale?.startsOn ?? null,
      endsOn: conflict.sale?.endsOn ?? null,
    });
  }
  return list;
}

/** Message of a failed sale request (French). */
export function saleErrorMessage(error, t = frenchT) {
  switch (error?.code) {
    case 'SALE_OVERLAP':
      return t(
        'Une offre est déjà en cours ou programmée pour certaines prestations. Rien n’a été enregistré : annulez d’abord l’offre existante, puis lancez la nouvelle.'
      );
    case 'SALE_ALREADY_STARTED':
      return t(
        'Cette offre a déjà commencé : elle ne peut plus être supprimée, seulement annulée.'
      );
    case 'SALE_NOT_ACTIVE':
      return t('Cette offre n’est plus en cours. La liste est mise à jour.');
    case 'SALE_NOT_FOUND':
      return t('Cette offre n’existe plus. La liste est mise à jour.');
    case 'SALE_BUSY':
      return t(
        'Les offres sont en cours de modification. Réessayez dans quelques secondes.'
      );
    case 'IDEMPOTENCY_KEY_REUSED':
      return t(
        'Cette demande a déjà servi. Vérifiez la liste des offres, puis lancez à nouveau.'
      );
    case 'VALIDATION_FAILED':
      return t(
        'Certaines informations sont refusées. Vérifiez les champs signalés.'
      );
    default:
      return bookingErrorMessage(error, t);
  }
}

/** The sale changed on the server meanwhile: reload the list. */
export const saleIsStale = (error) =>
  ['SALE_NOT_ACTIVE', 'SALE_NOT_FOUND', 'SALE_ALREADY_STARTED'].includes(
    error?.code
  );
