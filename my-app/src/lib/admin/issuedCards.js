/*
 * Gift cards issued by the administration (« Envoyer une carte cadeau »).
 * Massage-backend PR #66, docs/gift-card-requests.md:
 *
 * - the card is sold outside the site and sent to the buyer, who hands it
 *   on (owner, 2026-12-21, admin mock-up « Подарункові сертифікати »;
 *   Massage-backend PR #79): the buyer's e-mail is required, their names
 *   optional; the recipient's first and last name are required, their
 *   e-mail optional (« + Ajouter l’e-mail du bénéficiaire »). With both
 *   addresses each gets the card (one e-mail when they are the same).
 *   Without the buyer's name the recipient's e-mail does not mention a giver;
 * - `kind` « service »: one massage of one duration (`serviceId`, a row of
 *   the catalogue); « amount »: a value in whole cents; « abonnement »
 *   (2026-12-18): a package of sessions from content/abonnements.js, sent
 *   as `{ name, sessions, durationMinutes }` and kept by the server as given
 *   (its e-mails show the name and « sessions × duration », no price);
 * - `serialNumber` is typed by the admin, unique regardless of case
 *   (409 GIFT_CARD_SERIAL_TAKEN);
 * - `issuedOn` is today (the form has no issue date since the mock-up);
 *   `validUntil` by default 6 calendar months later (the last day of the
 *   month when that day does not exist: 31 August → 28/29 February). The
 *   admin may change it.
 *
 * The checks below are hints; the server decides.
 * Pure, relative imports only — tested with `node --test`.
 */

import { frenchT, msg } from '../../i18n/translate.js';

import { giftCardAbonnements } from '../../content/abonnements.js';
import { bookingErrorMessage } from '../booking/labels.js';
import { eurosToCents } from './sales.js';

export const ISSUED_PATH = '/api/admin/gift-cards';
export const ISSUED_ROUTE = `${ISSUED_PATH}/{giftCardId}`;
export const issuedPath = (id) => `${ISSUED_PATH}/${encodeURIComponent(id)}`;
export const RESEND_ROUTE = `${ISSUED_ROUTE}/resend`;
export const resendPath = (id) => `${issuedPath(id)}/resend`;
export const ISSUED_PAGE_SIZE = 10;
export const issuedListPath = (page) =>
  `${ISSUED_PATH}?page=${page}&pageSize=${ISSUED_PAGE_SIZE}`;

/** Default validity (owner, 2026-12-02). */
export const DEFAULT_VALIDITY_MONTHS = 6;
export const SERIAL_MAX = 40;
export const NAME_MAX = 80;
export const MAX_AMOUNT_CENTS = 10_000_000;

const SERIAL_PATTERN = /^[\p{L}\p{N}/ -]+$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "2026-08-31" + 6 → "2027-02-28": same day, or the month's last day. */
export function addMonthsClamped(date, months) {
  const [y, m, d] = String(date).split('-').map(Number);
  if (!y || !m || !d) return '';
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${pad(year, 4)}-${pad(month)}-${pad(Math.min(d, lastDay))}`;
}

const person = () => ({ firstName: '', lastName: '', email: '' });

/**
 * Empty form: today, valid 6 months. `validUntilEdited` keeps the admin's
 * own end date when the issue date changes. `recipientEmailShown`: the
 * admin opened the recipient's e-mail field.
 */
export function newIssueForm(today) {
  return {
    sender: person(),
    recipient: person(),
    recipientEmailShown: false,
    kind: 'service',
    prestationKey: '',
    serviceId: '',
    abonnementGroup: '',
    abonnementKey: '',
    amount: '',
    serialNumber: '',
    issuedOn: today,
    validUntil: addMonthsClamped(today, DEFAULT_VALIDITY_MONTHS),
    validUntilEdited: false,
  };
}

/** The end date back to its default: 6 months after the issue date. */
export const withDefaultValidity = (form) => ({
  ...form,
  validUntil: addMonthsClamped(form.issuedOn, DEFAULT_VALIDITY_MONTHS),
  validUntilEdited: false,
});

/** The recipient's e-mail as sent: only when its field is open. */
const recipientEmail = (form) =>
  form.recipientEmailShown ? clean(form.recipient.email) : '';

/** New issue date; the end date follows it unless the admin changed it. */
export function withIssuedOn(form, issuedOn) {
  return {
    ...form,
    issuedOn,
    validUntil: form.validUntilEdited
      ? form.validUntil
      : addMonthsClamped(issuedOn, DEFAULT_VALIDITY_MONTHS),
  };
}

/**
 * Another massage: its single duration is chosen at once, otherwise the
 * admin picks one (the previous one is kept only if it belongs to it).
 */
export function withPrestation(form, prestation) {
  const variants = prestation?.variants ?? [];
  const keep = variants.some((service) => service.id === form.serviceId);
  return {
    ...form,
    prestationKey: prestation?.key ?? '',
    serviceId: keep
      ? form.serviceId
      : variants.length === 1
        ? variants[0].id
        : '',
  };
}

const clean = (value) => String(value ?? '').trim();

const NAME_FIELDS = ['firstName', 'lastName', 'email'];

/**
 * Errors by field path ("sender.email", "serviceId", …) — the form's own
 * checks, in the admin language. `services`: the catalogue rows.
 */
export function validateIssueForm(form, services, t = frenchT) {
  const errors = {};
  for (const who of ['sender', 'recipient']) {
    for (const field of NAME_FIELDS) {
      const value =
        who === 'recipient' && field === 'email'
          ? recipientEmail(form)
          : clean(form[who][field]);
      const key = `${who}.${field}`;
      // Optional: the buyer's names, the recipient's e-mail.
      const required = who === 'sender' ? field === 'email' : field !== 'email';
      if (!value && !required) continue;
      if (!value) {
        errors[key] =
          field === 'email'
            ? t('Indiquez l’e-mail de l’acheteur : la carte lui est envoyée.')
            : field === 'firstName'
              ? t('Indiquez le prénom.')
              : t('Indiquez le nom.');
      } else if (field === 'email' && !EMAIL_PATTERN.test(value)) {
        errors[key] = t('Cette adresse e-mail n’est pas valide.');
      } else if (field !== 'email' && value.length > NAME_MAX) {
        errors[key] = t('{max} caractères au maximum.', { max: NAME_MAX });
      }
    }
  }
  if (form.kind === 'service') {
    if (!form.prestationKey) errors.prestationKey = t('Choisissez le massage.');
    else if (!services?.some((service) => service.id === form.serviceId))
      errors.serviceId = t('Choisissez la durée.');
  } else if (form.kind === 'abonnement') {
    if (!abonnementOf(form))
      errors.abonnementKey = t('Choisissez l’abonnement.');
  } else {
    const cents = eurosToCents(form.amount);
    if (!clean(form.amount)) errors.amount = t('Indiquez le montant.');
    else if (cents === null || cents <= 0 || cents > MAX_AMOUNT_CENTS)
      errors.amount = t('Montant refusé : un nombre supérieur à 0, en euros.');
  }
  const serial = clean(form.serialNumber);
  if (!serial) errors.serialNumber = t('Indiquez le numéro de la carte.');
  else if (serial.length > SERIAL_MAX)
    errors.serialNumber = t('{max} caractères au maximum.', {
      max: SERIAL_MAX,
    });
  else if (!SERIAL_PATTERN.test(serial))
    errors.serialNumber = t(
      'Lettres, chiffres, « - », « / » et espaces uniquement.'
    );
  if (!form.issuedOn) errors.issuedOn = t('Choisissez la date d’émission.');
  if (!form.validUntil) errors.validUntil = t('Choisissez la date de fin.');
  else if (form.issuedOn && form.validUntil < form.issuedOn)
    errors.validUntil = t('La fin ne peut pas précéder la date d’émission.');
  return errors;
}

/** The package chosen in the form (giftCardAbonnements entry) or null. */
export const abonnementOf = (form) =>
  giftCardAbonnements().find((item) => item.key === form.abonnementKey) ?? null;

export const hasIssueErrors = (errors) => Object.keys(errors).length > 0;

const personBody = (value) => ({
  firstName: clean(value.firstName),
  lastName: clean(value.lastName),
  email: clean(value.email).toLowerCase(),
});

/** The filled fields only (the buyer's names, the recipient's e-mail are optional). */
const filled = (value) =>
  Object.fromEntries(
    Object.entries(personBody(value)).filter(([, text]) => text !== '')
  );

const abonnementBody = (item) =>
  item
    ? {
        name: item.name,
        sessions: item.sessions,
        durationMinutes: item.durationMinutes,
      }
    : null;

/** POST /api/admin/gift-cards body (no recipient e-mail when none is given). */
export function issueBody(form) {
  const sender = filled(form.sender);
  return {
    kind: form.kind,
    ...(form.kind === 'service'
      ? { serviceId: form.serviceId }
      : form.kind === 'abonnement'
        ? { abonnement: abonnementBody(abonnementOf(form)) }
        : { amountCents: eurosToCents(form.amount) }),
    serialNumber: clean(form.serialNumber),
    ...(Object.keys(sender).length ? { sender } : {}),
    recipient: filled({ ...form.recipient, email: recipientEmail(form) }),
    issuedOn: form.issuedOn,
    validUntil: form.validUntil,
  };
}

/** Both e-mails are the same: one e-mail only (the recipient's). */
export const sameAddress = (form) =>
  clean(form.sender.email).toLowerCase() !== '' &&
  clean(form.sender.email).toLowerCase() === recipientEmail(form).toLowerCase();

/** Who gets an e-mail when the card is sent: 'sender' and/or 'recipient'. */
export function formAudiences(form) {
  const buyer = clean(form.sender.email) !== '';
  const recipient = recipientEmail(form) !== '';
  if (!recipient) return buyer ? ['sender'] : [];
  if (!buyer || sameAddress(form)) return ['recipient'];
  return ['sender', 'recipient'];
}

/* --- Server errors ---------------------------------------------------------- */

const FIELD_MESSAGES = {
  serialNumber: msg(
    'Numéro refusé : lettres, chiffres, « - », « / » et espaces.'
  ),
  serviceId: msg('Cette prestation n’est plus proposée.'),
  amountCents: msg('Montant refusé : un nombre supérieur à 0, en euros.'),
  abonnement: msg('Cet abonnement est refusé : choisissez-en un autre.'),
  issuedOn: msg('Date d’émission refusée.'),
  validUntil: msg('Date de fin refusée : pas avant la date d’émission.'),
  firstName: msg('Prénom refusé : une ligne, 80 caractères au maximum.'),
  lastName: msg('Nom refusé : une ligne, 80 caractères au maximum.'),
  email: msg('Cette adresse e-mail n’est pas valide.'),
};

/** Field errors of a refused POST, by the same paths as the form's. */
export function issueErrorsFrom(error, t = frenchT) {
  const errors = {};
  if (error?.code === 'VALIDATION_FAILED') {
    for (const entry of error.details?.errors ?? []) {
      const field = [].concat(entry?.field ?? []).map(String);
      const last = field[field.length - 1];
      if (field[0] === 'abonnement') {
        errors.abonnementKey = t(FIELD_MESSAGES.abonnement);
        continue;
      }
      const key =
        field[0] === 'sender' || field[0] === 'recipient'
          ? `${field[0]}.${last}`
          : field[0] === 'amountCents'
            ? 'amount'
            : field[0];
      if (FIELD_MESSAGES[last]) errors[key] = t(FIELD_MESSAGES[last]);
    }
  }
  if (error?.code === 'GIFT_CARD_SERIAL_TAKEN')
    errors.serialNumber = t('Ce numéro est déjà utilisé par une autre carte.');
  if (error?.code === 'SERVICE_NOT_FOUND')
    errors.serviceId = t(FIELD_MESSAGES.serviceId);
  return errors;
}

/** Message of a failed gift card request (admin language). */
export function issueErrorMessage(error, t = frenchT) {
  switch (error?.code) {
    case 'GIFT_CARD_SERIAL_TAKEN':
      return t(
        'Ce numéro de carte existe déjà. Rien n’a été envoyé : choisissez un autre numéro.'
      );
    case 'SERVICE_NOT_FOUND':
      return t(
        'Cette prestation n’est plus proposée. Rien n’a été envoyé : choisissez-en une autre.'
      );
    case 'GIFT_CARD_DATA_ERASED':
      return t(
        'Les noms et e-mails de cette carte ont été effacés (fin de la durée de conservation) : elle ne peut plus être renvoyée.'
      );
    case 'GIFT_CARD_NOT_FOUND':
      return t('Cette carte n’existe plus. La liste est mise à jour.');
    case 'GIFT_CARD_SENDER_EMAIL_MISSING':
      return t(
        'Aucun e-mail n’a été indiqué pour l’acheteur : seul le bénéficiaire peut recevoir la carte.'
      );
    case 'GIFT_CARD_RECIPIENT_EMAIL_MISSING':
      return t(
        'Aucun e-mail n’a été indiqué pour le bénéficiaire : seul l’acheteur peut recevoir la carte.'
      );
    case 'IDEMPOTENCY_KEY_REUSED':
      return t(
        'Cette demande a déjà servi. Vérifiez la liste des cartes envoyées, puis recommencez.'
      );
    case 'VALIDATION_FAILED':
      return t(
        'Certaines informations sont refusées. Vérifiez les champs signalés.'
      );
    default:
      return bookingErrorMessage(error, t);
  }
}

/* --- List ------------------------------------------------------------------- */

export const EMAIL_STATUSES = {
  sent: { label: msg('Envoyé'), tone: 'accent' },
  pending: { label: msg('En cours d’envoi'), tone: 'muted' },
  failed: { label: msg('Échec de l’envoi'), tone: 'error' },
};

/**
 * "Paul Martin" (or the part that was given); null when no name was given
 * or the data was erased (retention).
 */
export const fullName = (who) =>
  who && (who.firstName || who.lastName)
    ? [who.firstName, who.lastName].filter(Boolean).join(' ')
    : null;

/**
 * The e-mails of a card as rows: `{ who, name, email, status }`. A card to
 * one address has one row: the recipient's, or the buyer's when the
 * recipient has no e-mail (`emails.sender` / `emails.recipient` null).
 */
export function emailRows(card) {
  const rows = [];
  for (const who of ['sender', 'recipient']) {
    const email = card?.emails?.[who] ?? null;
    if (!email && (who === 'sender' || card?.emails?.sender)) continue;
    rows.push({
      who,
      name: fullName(card?.[who]),
      email: card?.[who]?.email ?? null,
      status: email?.status ?? null,
    });
  }
  return rows;
}

/**
 * Names and e-mails erased (12 months after the end of validity). A card
 * without a sender is not erased: `personalDataErasedAt` tells.
 */
export const isErased = (card) =>
  Boolean(card?.personalDataErasedAt) || !card?.recipient;

/**
 * Who gives the card, for the list: the name, else the e-mail, else null
 * (no giver given, or erased — see isErased).
 */
export const senderLabel = (who) => fullName(who) ?? (who?.email || null);

/** The form's sender as typed: name, else e-mail, else null. */
export const formSender = (form) =>
  senderLabel({
    firstName: clean(form.sender.firstName),
    lastName: clean(form.sender.lastName),
    email: clean(form.sender.email),
  });

/** A card whose e-mail failed: shown first in its row. */
export const hasFailedEmail = (card) =>
  !isErased(card) && emailRows(card).some((row) => row.status === 'failed');
