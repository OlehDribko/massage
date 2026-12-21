'use client';

import { useId, useRef, useState } from 'react';

import AdminShell, { AdminError } from '@/components/admin/AdminShell';
import GiftCardTabs from '@/components/admin/GiftCardTabs';
import PillField from '@/components/admin/PillField';
import { useAccountData } from '@/components/auth/useAccountData';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DateField from '@/components/ui/DateField';
import Notice from '@/components/ui/Notice';
import StickyActions from '@/components/admin/StickyActions';
import { focusFirstError } from '@/lib/focusFirstError';
import PillButton from '@/components/ui/PillButton';
import StatusBadge from '@/components/ui/StatusBadge';
import SuccessDialog from '@/components/ui/SuccessDialog';
import { ABONNEMENTS, giftCardAbonnements } from '@/content/abonnements';
import { CATEGORIES, SERVICE_GROUPS } from '@/content/services';
import { useFormat, useServiceName, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import { createBlockIntent } from '@/lib/admin/blocks';
import {
  DEFAULT_VALIDITY_MONTHS,
  EMAIL_STATUSES,
  abonnementOf,
  ISSUED_PATH,
  RESEND_ROUTE,
  emailRows,
  formSender,
  fullName,
  hasFailedEmail,
  isErased,
  hasIssueErrors,
  issueBody,
  issueErrorMessage,
  issueErrorsFrom,
  issuedListPath,
  newIssueForm,
  resendPath,
  sameAddress,
  senderLabel,
  validateIssueForm,
  withIssuedOn,
  withPrestation,
} from '@/lib/admin/issuedCards';
import { ADMIN_SERVICES_PATH } from '@/lib/admin/sales';
import { validatorFor } from '@/lib/api/contract';
import { OTHERS, buildCatalog, catalogSections } from '@/lib/booking/catalog';
import { isRetryable } from '@/lib/booking/labels';
import { studioToday } from '@/lib/format';

const checkServices = validatorFor('adminServices');
const checkCard = validatorFor('giftCard');
const checkCards = validatorFor('giftCards');
const checkResend = validatorFor('giftCardResend');

/** Card of the site (as the offers page): cream, soft border. */
const CARD =
  'border-secondary-200 bg-secondary-100 flex flex-col gap-5 rounded-[20px] border px-5 py-6 sm:rounded-3xl sm:px-8 sm:py-7';
const HEADING = 'font-faustina text-third-900 text-[1.75rem] leading-tight';
const STEP = 'font-montserrat text-body font-medium text-gray-900';
const SECTION_LABEL =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase';
const LIST_BOX =
  'flex w-full flex-col divide-y divide-black/7 overflow-hidden rounded-[20px] border border-black/7 bg-white sm:rounded-3xl';

function Chevron({ open, className = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
      className={`size-5 shrink-0 text-gray-900 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''} ${className}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/**
 * « Abonnement Massage Tuina · 5 séances × 1 h » in the admin language: the
 * stored name is French, made of catalogue texts joined by « · ».
 */
function useAbonnementLabel() {
  const t = useT();
  const { formatDuration } = useFormat();
  return (abonnement) =>
    `${abonnement.name
      .split(' · ')
      .map((part) => t(part))
      .join(
        ' · '
      )} · ${t('{n} séances', { n: abonnement.sessions })} × ${formatDuration(abonnement.durationMinutes)}`;
}

/** « Massage Tuina · 1 h », a package or « 120 € » — what the card gives. */
function useCardGift() {
  const serviceName = useServiceName();
  const abonnementLabel = useAbonnementLabel();
  const { formatDuration, formatPrice } = useFormat();
  return (card) =>
    card.kind === 'service' && card.service
      ? `${serviceName(card.service)} · ${formatDuration(card.service.durationMinutes)}`
      : card.kind === 'abonnement' && card.abonnement
        ? abonnementLabel(card.abonnement)
        : formatPrice(card.amountCents ?? 0);
}

/* --- Form ------------------------------------------------------------------- */

/** First name, last name and e-mail of one person. */
function PersonFields({ who, title, hint, value, errors, onChange }) {
  const t = useT();
  const base = useId();
  const set = (field) => (event) =>
    onChange({ ...value, [field]: event.target.value });
  const error = (field) => errors[`${who}.${field}`];
  return (
    <div className={CARD}>
      <div className="flex flex-col gap-1">
        <p className={STEP}>{title}</p>
        <p className="font-montserrat text-body-sm text-gray-800">{hint}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <PillField
          id={`${base}-first`}
          label={t('Prénom')}
          autoComplete="off"
          value={value.firstName}
          error={error('firstName')}
          onChange={set('firstName')}
        />
        <PillField
          id={`${base}-last`}
          label={t('Nom')}
          autoComplete="off"
          value={value.lastName}
          error={error('lastName')}
          onChange={set('lastName')}
        />
        <PillField
          id={`${base}-email`}
          label={t('E-mail')}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={value.email}
          error={error('email')}
          onChange={set('email')}
          className="sm:col-span-2"
        />
      </div>
    </div>
  );
}

/** Two choices as cards: a massage or an amount. */
function KindChoice({ value, onChange }) {
  const t = useT();
  const name = useId();
  const options = [
    {
      key: 'service',
      title: t('Un massage'),
      text: t('Une prestation précise, avec sa durée.'),
    },
    {
      key: 'abonnement',
      title: t('Un abonnement'),
      text: t('Plusieurs séances d’une même durée, comme sur le site.'),
    },
    {
      key: 'amount',
      title: t('Un montant'),
      text: t('Une valeur en euros, pour le soin de son choix.'),
    },
  ];
  return (
    <div
      role="radiogroup"
      aria-label={t('Type de carte')}
      className="grid gap-3 lg:grid-cols-3"
    >
      {options.map((option) => (
        <label
          key={option.key}
          className={`font-montserrat has-[:focus-visible]:outline-third-200 flex cursor-pointer items-start gap-3 rounded-2xl border bg-white px-4 py-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
            value === option.key
              ? 'border-third-200 ring-third-200 ring-1'
              : 'hover:border-third-200 border-black/10'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={option.key}
            checked={value === option.key}
            onChange={() => onChange(option.key)}
            className="accent-third-200 mt-1 size-4 shrink-0"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-base font-semibold text-gray-900">
              {option.title}
            </span>
            <span className="text-body-sm text-gray-800">{option.text}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * The package: a drop-down list of the site's packages (content/abonnements.js),
 * grouped as in the catalogue, each with its duration, sessions and price.
 */
function AbonnementPicker({ value, error, onChange }) {
  const t = useT();
  const { formatDuration, formatPrice } = useFormat();
  const selectId = useId();
  const messageId = `${selectId}-message`;
  const choices = giftCardAbonnements();
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className="font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase"
      >
        {t('Abonnement')}
      </label>
      <div
        className={`focus-within:outline-third-200 relative flex h-12 items-center rounded-full border bg-white focus-within:outline-2 focus-within:outline-offset-1 ${
          error ? 'border-error' : 'border-black/15'
        }`}
      >
        <select
          id={selectId}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="font-montserrat h-full w-full min-w-0 cursor-pointer appearance-none rounded-full bg-transparent pr-12 pl-5 text-base font-medium tracking-[0.01em] text-gray-900 focus:outline-none"
        >
          <option value="">{t('Choisir un abonnement…')}</option>
          {ABONNEMENTS.map((abonnement) => (
            <optgroup key={abonnement.key} label={t(abonnement.title)}>
              {choices
                .filter((item) => item.abonnement === abonnement)
                .map((item) => {
                  const part = item.name.split(' · ')[1];
                  return (
                    <option key={item.key} value={item.key}>
                      {[
                        part ? t(part) : null,
                        formatDuration(item.durationMinutes),
                        t('{n} séances', { n: item.sessions }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      {` — ${formatPrice(item.priceCents)}`}
                    </option>
                  );
                })}
            </optgroup>
          ))}
        </select>
        <Chevron className="pointer-events-none absolute right-4" />
      </div>
      {error ? (
        <p
          id={messageId}
          role="alert"
          className="font-montserrat text-body-sm text-error"
        >
          {error}
        </p>
      ) : (
        <p className="font-montserrat text-body-sm text-gray-800">
          {t(
            'La carte et l’e-mail indiquent l’abonnement et le nombre de séances, sans le prix.'
          )}
        </p>
      )}
    </div>
  );
}

/**
 * The massage: a drop-down list of the catalogue by category, then its
 * durations as small cards with the regular price.
 */
function MassagePicker({ sections, form, errors, onPrestation, onService }) {
  const t = useT();
  const serviceName = useServiceName();
  const { formatDuration, formatPrice } = useFormat();
  const selectId = useId();
  const radioName = useId();
  const messageId = `${selectId}-message`;
  const prestation = sections
    .flatMap((section) => section.items)
    .find((item) => item.key === form.prestationKey);
  const titleOf = (key) =>
    key === OTHERS
      ? t('Autres prestations')
      : t(CATEGORIES.find((category) => category.key === key)?.label ?? key);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={selectId}
          className="font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase"
        >
          {t('Massage')}
        </label>
        <div
          className={`focus-within:outline-third-200 relative flex h-12 items-center rounded-full border bg-white focus-within:outline-2 focus-within:outline-offset-1 ${
            errors.prestationKey ? 'border-error' : 'border-black/15'
          }`}
        >
          <select
            id={selectId}
            value={form.prestationKey}
            aria-invalid={errors.prestationKey ? true : undefined}
            aria-describedby={errors.prestationKey ? messageId : undefined}
            onChange={(event) =>
              onPrestation(
                sections
                  .flatMap((section) => section.items)
                  .find((item) => item.key === event.target.value) ?? null
              )
            }
            className="font-montserrat h-full w-full min-w-0 cursor-pointer appearance-none rounded-full bg-transparent pr-12 pl-5 text-base font-medium tracking-[0.01em] text-gray-900 focus:outline-none"
          >
            <option value="">{t('Choisir un massage…')}</option>
            {sections.map((section) => (
              <optgroup key={section.key} label={titleOf(section.key)}>
                {section.items.map((item) => (
                  <option key={item.key} value={item.key}>
                    {serviceName(item)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <Chevron className="pointer-events-none absolute right-4" />
        </div>
        {errors.prestationKey ? (
          <p
            id={messageId}
            role="alert"
            className="font-montserrat text-body-sm text-error"
          >
            {errors.prestationKey}
          </p>
        ) : null}
      </div>

      {prestation ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="font-montserrat text-label-sm mb-1.5 font-medium tracking-[0.08em] text-gray-800 uppercase">
            {t('Durée')}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {prestation.variants.map((service) => (
              <label
                key={service.id}
                className={`font-montserrat has-[:focus-visible]:outline-third-200 flex cursor-pointer items-center gap-3 rounded-2xl border bg-white px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                  form.serviceId === service.id
                    ? 'border-third-200 ring-third-200 ring-1'
                    : 'hover:border-third-200 border-black/10'
                }`}
              >
                <input
                  type="radio"
                  name={radioName}
                  value={service.id}
                  checked={form.serviceId === service.id}
                  onChange={() => onService(service.id)}
                  className="accent-third-200 size-4 shrink-0"
                />
                <span className="flex flex-1 items-baseline justify-between gap-3">
                  <span className="text-base font-semibold text-gray-900">
                    {formatDuration(service.durationMinutes)}
                  </span>
                  <span className="text-body-sm text-gray-800">
                    {formatPrice(service.priceCents)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {errors.serviceId ? (
            <p role="alert" className="font-montserrat text-body-sm text-error">
              {errors.serviceId}
            </p>
          ) : null}
        </fieldset>
      ) : errors.serviceId ? (
        <p role="alert" className="font-montserrat text-body-sm text-error">
          {errors.serviceId}
        </p>
      ) : null}
    </div>
  );
}

function IssueForm({ services, controller, onSending, onIssued, onFailed }) {
  const t = useT();
  const serviceName = useServiceName();
  const abonnementLabel = useAbonnementLabel();
  const { formatDuration, formatLocalDate, formatPrice } = useFormat();
  const [today] = useState(() => studioToday());
  const [form, setForm] = useState(() => newIssueForm(today));
  const [touched, setTouched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState(null);
  const [pending, setPending] = useState(false);
  const [intent] = useState(() => createBlockIntent());
  const busy = useRef(false);
  const formRef = useRef(null);
  // The bar sticks while the form differs from a new empty one.
  const [blank] = useState(() => JSON.stringify(newIssueForm(today)));
  const ids = {
    serial: useId(),
    amount: useId(),
    issuedOn: useId(),
    validUntil: useId(),
  };
  const sections = catalogSections(
    buildCatalog(services, SERVICE_GROUPS),
    CATEGORIES
  );

  const hints = touched ? validateIssueForm(form, services, t) : {};
  const errors = { ...(failure ? issueErrorsFrom(failure, t) : {}), ...hints };

  const change = (next) => {
    setForm(next);
    if (failure && !isRetryable(failure)) setFailure(null);
  };
  const setPerson = (who) => (value) => change({ ...form, [who]: value });

  const review = (event) => {
    event.preventDefault();
    setTouched(true);
    if (hasIssueErrors(validateIssueForm(form, services, t))) {
      focusFirstError(formRef);
      return;
    }
    setConfirming(true);
  };

  const send = async () => {
    if (busy.current) return;
    const body = issueBody(form);
    busy.current = true;
    setPending(true);
    setFailure(null);
    // No waiting in the dialog (owner's decision 2026-12-17): it closes at
    // once and the list shows the card as « being sent »; the e-mails go
    // out in the background and their status is in the card's row.
    setConfirming(false);
    onSending({
      serialNumber: body.serialNumber,
      gift,
      recipient: name('recipient'),
    });
    try {
      const answer = await controller.api(ISSUED_PATH, {
        method: 'POST',
        headers: { 'Idempotency-Key': intent.keyFor(body) },
        body,
        validate: checkCard,
        route: ISSUED_PATH,
      });
      intent.settle(null);
      onIssued(answer.giftCard);
    } catch (error) {
      intent.settle(error);
      setFailure(error);
      onFailed();
      // The form keeps its values: the error is shown next to its field,
      // or above the button (« Vérifier et envoyer » tries again).
      focusFirstError(formRef);
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const service = services.find((item) => item.id === form.serviceId);
  const abonnement = abonnementOf(form);
  const gift =
    form.kind === 'service'
      ? service
        ? `${serviceName(service)} · ${formatDuration(service.durationMinutes)}`
        : ''
      : form.kind === 'abonnement'
        ? abonnement
          ? abonnementLabel(abonnement)
          : ''
        : formatPrice(issueBody(form).amountCents ?? 0);
  const name = (who) =>
    `${form[who].firstName.trim()} ${form[who].lastName.trim()}`.trim();

  return (
    <form
      ref={formRef}
      onSubmit={review}
      noValidate
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <h2 className={HEADING}>{t('Nouvelle carte cadeau')}</h2>
        <p className="font-montserrat text-body max-w-3xl text-gray-800">
          {t(
            'La carte est vendue au cabinet. Indiquez à qui elle est offerte : cette personne la reçoit par e-mail, avec son numéro et sa date de validité. L’acheteur est facultatif.'
          )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PersonFields
          who="sender"
          title={t('1. De la part de (facultatif)')}
          hint={t(
            'Sans nom, l’e-mail du bénéficiaire ne dit pas qui offre la carte. Sans e-mail, l’acheteur ne reçoit pas de copie.'
          )}
          value={form.sender}
          errors={errors}
          onChange={setPerson('sender')}
        />
        <PersonFields
          who="recipient"
          title={t('2. Pour')}
          hint={t('La personne qui profitera du soin.')}
          value={form.recipient}
          errors={errors}
          onChange={setPerson('recipient')}
        />
      </div>
      {sameAddress(form) ? (
        <Notice>
          {t(
            'Les deux adresses sont identiques : un seul e-mail sera envoyé, celui du bénéficiaire.'
          )}
        </Notice>
      ) : null}

      <div className={CARD}>
        <p className={STEP}>{t('3. Contenu de la carte')}</p>
        <KindChoice
          value={form.kind}
          onChange={(kind) => change({ ...form, kind })}
        />
        {form.kind === 'service' ? (
          <MassagePicker
            sections={sections}
            form={form}
            errors={errors}
            onPrestation={(prestation) =>
              change(withPrestation(form, prestation))
            }
            onService={(serviceId) => change({ ...form, serviceId })}
          />
        ) : form.kind === 'abonnement' ? (
          <AbonnementPicker
            value={form.abonnementKey}
            error={errors.abonnementKey}
            onChange={(abonnementKey) => change({ ...form, abonnementKey })}
          />
        ) : (
          <PillField
            id={ids.amount}
            label={t('Montant')}
            unit="€"
            inputMode="decimal"
            placeholder="120"
            value={form.amount}
            error={errors.amount}
            onChange={(event) =>
              change({ ...form, amount: event.target.value })
            }
            className="sm:max-w-xs"
          />
        )}
      </div>

      <div className={CARD}>
        <p className={STEP}>{t('4. Numéro et validité')}</p>
        <PillField
          id={ids.serial}
          label={t('N° de la carte')}
          placeholder="CC-2026-0004"
          autoComplete="off"
          value={form.serialNumber}
          error={errors.serialNumber}
          hint={t(
            'Le numéro inscrit sur la carte. Il ne peut servir qu’une fois.'
          )}
          onChange={(event) =>
            change({ ...form, serialNumber: event.target.value })
          }
          className="sm:max-w-md"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <DateField
              wide
              buttonId={ids.issuedOn}
              label={t('Date d’émission')}
              value={form.issuedOn}
              today={today}
              invalid={Boolean(errors.issuedOn)}
              onChange={(date) => change(withIssuedOn(form, date))}
            />
            {errors.issuedOn ? (
              <p
                role="alert"
                className="font-montserrat text-body-sm text-error text-center"
              >
                {errors.issuedOn}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <DateField
              wide
              buttonId={ids.validUntil}
              label={t('Valable jusqu’au (inclus)')}
              value={form.validUntil}
              today={today}
              min={form.issuedOn || undefined}
              invalid={Boolean(errors.validUntil)}
              onChange={(date) =>
                change({ ...form, validUntil: date, validUntilEdited: true })
              }
            />
            {errors.validUntil ? (
              <p
                role="alert"
                className="font-montserrat text-body-sm text-error text-center"
              >
                {errors.validUntil}
              </p>
            ) : null}
          </div>
        </div>
        <p className="font-montserrat text-center text-xs text-gray-800">
          {t('Par défaut, la carte est valable {n} mois.', {
            n: DEFAULT_VALIDITY_MONTHS,
          })}
        </p>
      </div>

      <StickyActions
        active={JSON.stringify(form) !== blank}
        className={`${CARD} sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex flex-col gap-3">
          <p className="font-montserrat text-body text-gray-800">
            {t('Vous pourrez relire la carte avant l’envoi.')}
          </p>
          {failure && !confirming ? (
            <div role="alert">
              <Notice tone="error">{issueErrorMessage(failure, t)}</Notice>
            </div>
          ) : null}
        </div>
        <PillButton
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="shrink-0 disabled:opacity-60 max-sm:w-full"
        >
          {pending ? t('Envoi en cours…') : t('Vérifier et envoyer')}
        </PillButton>
      </StickyActions>

      <ConfirmDialog
        open={confirming}
        title={t('Envoyer la carte cadeau ?')}
        confirmLabel={
          failure && isRetryable(failure) ? t('Réessayer') : t('Oui, envoyer')
        }
        error={failure ? issueErrorMessage(failure, t) : null}
        onConfirm={send}
        onClose={() => setConfirming(false)}
      >
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-left">
          <dt className="text-gray-800">{t('N°')}</dt>
          <dd className="font-medium text-gray-900">
            {form.serialNumber.trim()}
          </dd>
          <dt className="text-gray-800">{t('Carte')}</dt>
          <dd className="font-medium text-gray-900">{gift}</dd>
          <dt className="text-gray-800">{t('De')}</dt>
          <dd className="break-words text-gray-900">
            {[name('sender'), form.sender.email.trim()]
              .filter(Boolean)
              .join(' · ') || t('Non indiqué')}
          </dd>
          <dt className="text-gray-800">{t('Pour')}</dt>
          <dd className="break-words text-gray-900">
            {name('recipient')} · {form.recipient.email.trim()}
          </dd>
          <dt className="text-gray-800">{t('Validité')}</dt>
          <dd className="text-gray-900">
            {t('du {start} au {end}', {
              start: formatLocalDate(form.issuedOn, { year: true }),
              end: formatLocalDate(form.validUntil, { year: true }),
            })}
          </dd>
        </dl>
        <p className="mt-4">
          {sameAddress(form) || !form.sender.email.trim()
            ? t('Un e-mail sera envoyé au bénéficiaire.')
            : t('Deux e-mails seront envoyés : à {sender} et à {recipient}.', {
                sender: formSender(form),
                recipient: name('recipient'),
              })}
        </p>
      </ConfirmDialog>
    </form>
  );
}

/* --- Sent cards ------------------------------------------------------------- */

function CardRow({ card, open, onToggle, onResend }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const gift = useCardGift();
  const panelId = useId();
  const sender =
    senderLabel(card.sender) ??
    (isErased(card) ? t('données effacées') : t('acheteur non indiqué'));
  const recipient = fullName(card.recipient) ?? t('données effacées');

  return (
    <div className="font-montserrat">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="hover:bg-secondary-50 focus-visible:outline-third-200 flex w-full items-center gap-4 px-4 py-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6 sm:py-5"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base leading-normal font-semibold text-gray-900 sm:text-[1.0625rem]">
              {t('N° {serial}', { serial: card.serialNumber })} · {gift(card)}
            </span>
            {hasFailedEmail(card) ? (
              <StatusBadge tone="error">{t('E-mail non envoyé')}</StatusBadge>
            ) : null}
          </span>
          <span className="text-body-sm tracking-[0.01em] text-gray-800">
            {t('{sender} → {recipient} · émise le {date}', {
              sender,
              recipient,
              date: formatLocalDate(card.issuedOn, { year: true }),
            })}
          </span>
        </span>
        <Chevron open={open} />
      </button>
      {open ? (
        <div
          id={panelId}
          className="flex flex-col gap-4 px-4 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-6"
        >
          <div className="flex min-w-0 flex-col gap-3">
            <p className="text-body-sm text-gray-800">
              {t('Valable jusqu’au {date} inclus.', {
                date: formatLocalDate(card.validUntil, { year: true }),
              })}
            </p>
            {isErased(card) ? (
              <p className="text-body-sm text-gray-800">
                {t(
                  'Noms et e-mails effacés : la durée de conservation est terminée.'
                )}
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {emailRows(card).map((row) => {
                const status = EMAIL_STATUSES[row.status];
                return (
                  <li
                    key={row.who}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1"
                  >
                    <span className="text-body-sm break-all text-gray-900">
                      {row.who === 'sender'
                        ? t('À l’acheteur')
                        : t('Au bénéficiaire')}{' '}
                      · {row.email ?? t('données effacées')}
                    </span>
                    {status ? (
                      <StatusBadge tone={status.tone}>
                        {t(status.label)}
                      </StatusBadge>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
          {card.recipient?.email ? (
            <PillButton
              variant="outline"
              tone="dark"
              size="sm"
              onClick={() => onResend(card)}
              className="shrink-0 max-sm:w-full"
            >
              {t('Renvoyer l’e-mail')}
            </PillButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ResendDialog({ card, controller, onClose, onDone }) {
  const t = useT();
  const name = useId();
  const two = Boolean(card?.emails?.sender);
  const failed = card
    ? emailRows(card).filter((row) => row.status === 'failed')
    : [];
  const initial = !two
    ? 'recipient'
    : failed.length === 1
      ? failed[0].who
      : 'both';
  const [to, setTo] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [intent] = useState(() => createBlockIntent());
  const busy = useRef(false);

  const confirm = async () => {
    if (!card || busy.current) return;
    const body = { to: two ? to : 'recipient' };
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await controller.api(resendPath(card.id), {
        method: 'POST',
        headers: { 'Idempotency-Key': intent.keyFor({ id: card.id, ...body }) },
        body,
        validate: checkResend,
        route: RESEND_ROUTE,
      });
      intent.settle(null);
      onDone();
    } catch (caught) {
      intent.settle(caught);
      setError(caught);
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const options = [
    ['both', t('Aux deux')],
    [
      'sender',
      t('À l’acheteur : {name}', { name: senderLabel(card?.sender) ?? '' }),
    ],
    [
      'recipient',
      t('Au bénéficiaire : {name}', { name: fullName(card?.recipient) ?? '' }),
    ],
  ];

  return (
    <ConfirmDialog
      open={Boolean(card)}
      title={t('Renvoyer la carte n° {serial} ?', {
        serial: card?.serialNumber ?? '',
      })}
      confirmLabel={pending ? t('Un instant…') : t('Oui, renvoyer')}
      pending={pending}
      error={error ? issueErrorMessage(error, t) : null}
      onConfirm={confirm}
      onClose={onClose}
    >
      {two ? (
        <fieldset className="flex flex-col gap-2 text-left">
          <legend className="mb-2">{t('À qui renvoyer l’e-mail ?')}</legend>
          {options.map(([value, label]) => (
            <label key={value} className="flex items-center gap-3">
              <input
                type="radio"
                name={name}
                value={value}
                checked={to === value}
                onChange={() => setTo(value)}
                className="accent-third-200 size-4"
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p>
          {t('L’e-mail de la carte sera renvoyé à {email}.', {
            email: card?.recipient?.email ?? '',
          })}
        </p>
      )}
    </ConfirmDialog>
  );
}

/** The card just confirmed, while the server writes it: no number check yet. */
function SendingRow({ sending }) {
  const t = useT();
  return (
    <div
      role="status"
      className="font-montserrat flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6"
    >
      <span className="text-body text-gray-900">
        {t('N° {serial} · {gift} → {recipient}', {
          serial: sending.serialNumber,
          gift: sending.gift,
          recipient: sending.recipient,
        })}
      </span>
      <span className="text-body-sm text-third-200 animate-pulse font-medium">
        {t('Envoi en cours…')}
      </span>
    </div>
  );
}

function IssuedList({ enabled, controller, onResent, sending = null }) {
  const t = useT();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(() => new Set());
  const [resending, setResending] = useState(null);
  const { status, data, error, reload } = useAccountData(
    enabled ? issuedListPath(page) : null,
    { enabled, validate: checkCards }
  );
  const toggle = (id) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  let body;
  if (status === 'loading' || status === 'idle') {
    body = (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement des cartes…')}
      </p>
    );
  } else if (status === 'error' && !data) {
    body = (
      <AdminError
        error={error}
        onRetry={reload}
        message={issueErrorMessage(error, t)}
      />
    );
  } else {
    const pages = Math.max(1, Math.ceil(data.total / (data.pageSize || 1)));
    body =
      data.giftCards.length || sending ? (
        <div className="flex flex-col gap-4">
          <ul className={LIST_BOX}>
            {sending ? (
              <li>
                <SendingRow sending={sending} />
              </li>
            ) : null}
            {data.giftCards.map((card) => (
              <li key={card.id}>
                <CardRow
                  card={card}
                  open={open.has(card.id)}
                  onToggle={() => toggle(card.id)}
                  onResend={setResending}
                />
              </li>
            ))}
          </ul>
          {pages > 1 ? (
            <nav
              aria-label={t('Pages')}
              className="font-montserrat flex items-center justify-between gap-3"
            >
              <PillButton
                variant="outline"
                tone="dark"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="disabled:opacity-40"
              >
                {t('← Précédente')}
              </PillButton>
              <span className="text-body-sm text-gray-800">
                {data.page} / {pages}
              </span>
              <PillButton
                variant="outline"
                tone="dark"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
                className="disabled:opacity-40"
              >
                {t('Suivante →')}
              </PillButton>
            </nav>
          ) : null}
        </div>
      ) : (
        <p className="font-montserrat text-body-sm text-gray-800">
          {t('Aucune carte envoyée pour le moment.')}
        </p>
      );
  }

  return (
    <section aria-labelledby="cartes-envoyees" className="flex flex-col gap-4">
      <h2 id="cartes-envoyees" className={SECTION_LABEL}>
        {data
          ? t('Cartes envoyées ({n})', { n: data.total })
          : t('Cartes envoyées')}
      </h2>
      {body}
      <ResendDialog
        key={resending?.id ?? 'none'}
        card={resending}
        controller={controller}
        onClose={() => setResending(null)}
        onDone={() => {
          setResending(null);
          reload();
          onResent();
        }}
      />
    </section>
  );
}

/* --- Page ------------------------------------------------------------------- */

function IssuedCards({ enabled, controller }) {
  const t = useT();
  const { status, data, error, reload } = useAccountData(
    enabled ? ADMIN_SERVICES_PATH : null,
    { enabled, validate: checkServices }
  );
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [version, setVersion] = useState(0);
  // The card being sent (shown on top of the list until the answer).
  const [sending, setSending] = useState(null);

  let form;
  if (status === 'loading' || status === 'idle') {
    form = (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement des prestations…')}
      </p>
    );
  } else if (status === 'error' && !data) {
    form = (
      <AdminError
        error={error}
        onRetry={reload}
        message={issueErrorMessage(error, t)}
      />
    );
  } else {
    form = (
      <IssueForm
        key={`form-${formKey}`}
        services={data.services}
        controller={controller}
        onSending={setSending}
        onFailed={() => setSending(null)}
        onIssued={() => {
          setSending(null);
          setFormKey((value) => value + 1);
          setVersion((value) => value + 1);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-12">
      {form}
      {/* A new key after a card is sent: the list reloads from page 1. */}
      <IssuedList
        key={`list-${version}`}
        enabled={enabled}
        controller={controller}
        sending={sending}
        onResent={() => setDone({ resent: true })}
      />
      <SuccessDialog
        open={Boolean(done)}
        title={t('E-mail renvoyé')}
        closeLabel={t('Parfait')}
        onClose={() => setDone(null)}
      >
        <p>{t('L’e-mail de la carte part dans quelques instants.')}</p>
      </SuccessDialog>
    </div>
  );
}

/** /admin/cartes-cadeaux/envoyer — issue a gift card, the cards sent. */
export default function AdminIssuedCards() {
  const t = useT();
  return (
    <AdminShell
      title={rich(t('Cartes <accent>cadeaux</accent>'), {
        accent: (chunks) => <span className="heading-accent">{chunks}</span>,
      })}
      current="cartes-cadeaux"
      returnTo="/admin/cartes-cadeaux/envoyer"
    >
      {({ status, controller }) => (
        <div className="flex flex-col gap-10">
          <GiftCardTabs current="envoyer" />
          <IssuedCards enabled={status === 'admin'} controller={controller} />
        </div>
      )}
    </AdminShell>
  );
}
