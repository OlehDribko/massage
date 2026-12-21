'use client';

import { useEffect, useId, useRef, useState } from 'react';

import AdminShell, { AdminError } from '@/components/admin/AdminShell';
import GiftCardTabs from '@/components/admin/GiftCardTabs';
import { useAccountData } from '@/components/auth/useAccountData';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DatePicker from '@/components/ui/DatePicker';
import MaskIcon from '@/components/ui/MaskIcon';
import Notice from '@/components/ui/Notice';
import StickyActions from '@/components/admin/StickyActions';
import { focusFirstError } from '@/lib/focusFirstError';
import PillButton from '@/components/ui/PillButton';
import StatusBadge from '@/components/ui/StatusBadge';
import SuccessDialog from '@/components/ui/SuccessDialog';
import TextField from '@/components/ui/TextField';
import { ABONNEMENTS, giftCardAbonnements } from '@/content/abonnements';
import { CATEGORIES, SERVICE_GROUPS } from '@/content/services';
import { useFormat, useServiceName, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import { createBlockIntent } from '@/lib/admin/blocks';
import {
  DEFAULT_VALIDITY_MONTHS,
  EMAIL_STATUSES,
  abonnementOf,
  formAudiences,
  ISSUED_PATH,
  RESEND_ROUTE,
  emailRows,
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
  withDefaultValidity,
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

/*
 * Figma « Адмін · подарункові сертифікати » (1137:1660, 2026-12-20): cream
 * section cards with the section's name on the left (desktop), fields of
 * the UI kit « Inputs base » (underlined), the kind as pill tabs, the end
 * of validity with « Changer » and a calendar, a review window.
 */
const CARD =
  'rounded-[20px] border border-[#ebe2d4] bg-[#f7f3ee] px-5 py-6 sm:rounded-3xl sm:px-9 sm:py-8';
const CARD_TITLE =
  'font-montserrat text-[0.9375rem] leading-[1.2] font-semibold text-secondary-900';
const CARD_HINT = 'font-montserrat text-xs leading-[1.25] text-gray-200';
const FIELD_LABEL =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-200 uppercase';
const FIELD_LINE =
  'focus-within:border-third-200 relative flex items-center gap-2 border-b transition-colors motion-reduce:transition-none';
const FIELD_MESSAGE = 'font-montserrat text-body-sm pt-1';
const LINK_BUTTON =
  'font-montserrat text-third-200 hover:text-third-100 focus-visible:outline-third-200 text-[0.8125rem] leading-4 font-medium tracking-[0.05em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2';

function Chevron({ open, className = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
      className={`size-6 shrink-0 text-gray-900 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''} ${className}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** « Inputs base » as a drop-down list: label, value, chevron, underline. */
function SelectField({
  id,
  label,
  value,
  error,
  disabled = false,
  onChange,
  className = '',
  children,
}) {
  const messageId = `${id}-message`;
  return (
    <div className={`flex flex-col gap-0.5 ${className}`.trim()}>
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </label>
      <div
        className={`${FIELD_LINE} ${error ? 'border-error' : 'border-black/20'}`}
      >
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`font-montserrat text-body w-full min-w-0 cursor-pointer appearance-none bg-transparent py-2 pr-8 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${error ? 'text-error' : 'text-gray-900'}`}
        >
          {children}
        </select>
        <Chevron className="pointer-events-none absolute right-0" />
      </div>
      {error ? (
        <p id={messageId} className={`${FIELD_MESSAGE} text-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** One part of a section card: its name on the left (desktop), the fields. */
function PersonPart({ title, hint, children }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
      <div className="flex flex-col gap-1 lg:pt-1">
        <p className={CARD_TITLE}>{title}</p>
        <p className={CARD_HINT}>{hint}</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-8">
        {children}
      </div>
    </div>
  );
}

/** « From » (the buyer) and « To » (the recipient) in one card. */
function PeopleCard({ form, errors, onChange }) {
  const t = useT();
  const base = useId();
  const set = (who, field) => (event) =>
    onChange({ ...form, [who]: { ...form[who], [field]: event.target.value } });
  const error = (who, field) => errors[`${who}.${field}`];
  return (
    <div className={`${CARD} flex flex-col gap-9`}>
      <PersonPart title={t('De la part de')} hint={t('qui offre')}>
        <TextField
          id={`${base}-sender-first`}
          label={t('Prénom')}
          autoComplete="off"
          value={form.sender.firstName}
          error={error('sender', 'firstName')}
          onChange={set('sender', 'firstName')}
        />
        <TextField
          id={`${base}-sender-last`}
          label={t('Nom')}
          autoComplete="off"
          value={form.sender.lastName}
          error={error('sender', 'lastName')}
          onChange={set('sender', 'lastName')}
        />
        <TextField
          id={`${base}-sender-email`}
          label={t('E-mail de l’acheteur *')}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={form.sender.email}
          error={error('sender', 'email')}
          hint={t('La carte arrive ici : l’acheteur la remet lui-même.')}
          onChange={set('sender', 'email')}
          className="sm:col-span-2"
        />
      </PersonPart>
      <div aria-hidden className="h-px bg-[#e6dccd]" />
      <PersonPart title={t('Pour')} hint={t('qui viendra au massage')}>
        <TextField
          id={`${base}-recipient-first`}
          label={t('Prénom')}
          autoComplete="off"
          value={form.recipient.firstName}
          error={error('recipient', 'firstName')}
          onChange={set('recipient', 'firstName')}
        />
        <TextField
          id={`${base}-recipient-last`}
          label={t('Nom')}
          autoComplete="off"
          value={form.recipient.lastName}
          error={error('recipient', 'lastName')}
          onChange={set('recipient', 'lastName')}
        />
        {form.recipientEmailShown ? (
          <TextField
            id={`${base}-recipient-email`}
            label={t('E-mail du bénéficiaire')}
            type="email"
            inputMode="email"
            autoComplete="off"
            autoFocus
            value={form.recipient.email}
            error={error('recipient', 'email')}
            hint={t('Facultatif : le bénéficiaire reçoit aussi la carte.')}
            onChange={set('recipient', 'email')}
            className="sm:col-span-2"
          />
        ) : (
          <button
            type="button"
            onClick={() => onChange({ ...form, recipientEmailShown: true })}
            className={`${LINK_BUTTON} flex w-fit items-center gap-1.5 underline underline-offset-2 sm:col-span-2`}
          >
            <MaskIcon src="/icons/add.svg" className="size-4" />
            {t('Ajouter l’e-mail du bénéficiaire')}
          </button>
        )}
      </PersonPart>
      {sameAddress(form) ? (
        <Notice>
          {t(
            'Les deux adresses sont identiques : un seul e-mail sera envoyé, celui du bénéficiaire.'
          )}
        </Notice>
      ) : null}
    </div>
  );
}

/** Massage, package or amount: pill tabs (Figma « Tabs », Theme Dark). */
function KindTabs({ value, onChange }) {
  const t = useT();
  const options = [
    ['service', t('Massage')],
    ['abonnement', t('Abonnement')],
    ['amount', t('Montant')],
  ];
  return (
    <div
      role="radiogroup"
      aria-label={t('Type de carte')}
      className="flex flex-wrap gap-3"
    >
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={`font-montserrat focus-visible:outline-third-200 flex h-11 items-center rounded-full px-6 text-sm font-medium tracking-[0.01em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${
            value === key
              ? 'bg-primary-200 text-on-gold'
              : 'border-secondary-200 hover:border-third-200 border text-gray-900'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The massage, then its duration with the regular price. */
function MassageFields({ sections, form, errors, onPrestation, onService }) {
  const t = useT();
  const serviceName = useServiceName();
  const { formatDuration, formatPrice } = useFormat();
  const base = useId();
  const items = sections.flatMap((section) => section.items);
  const prestation = items.find((item) => item.key === form.prestationKey);
  const titleOf = (key) =>
    key === OTHERS
      ? t('Autres prestations')
      : t(CATEGORIES.find((category) => category.key === key)?.label ?? key);
  return (
    <>
      <SelectField
        id={`${base}-massage`}
        label={t('Massage *')}
        value={form.prestationKey}
        error={errors.prestationKey}
        onChange={(key) =>
          onPrestation(items.find((item) => item.key === key) ?? null)
        }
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
      </SelectField>
      <SelectField
        id={`${base}-duration`}
        label={t('Durée *')}
        value={form.serviceId}
        error={errors.serviceId}
        disabled={!prestation}
        onChange={onService}
      >
        <option value="">{t('Choisir la durée…')}</option>
        {(prestation?.variants ?? []).map((service) => (
          <option key={service.id} value={service.id}>
            {`${formatDuration(service.durationMinutes)} — ${formatPrice(service.priceCents)}`}
          </option>
        ))}
      </SelectField>
    </>
  );
}

/** The package (as on the site), then its number of sessions and price. */
function AbonnementFields({ form, error, onChange }) {
  const t = useT();
  const { formatDuration, formatPrice } = useFormat();
  const base = useId();
  const choices = giftCardAbonnements();
  const group = form.abonnementGroup;
  const options = choices.filter((item) => item.abonnement.key === group);
  return (
    <>
      <SelectField
        id={`${base}-abonnement`}
        label={t('Abonnement *')}
        value={group}
        error={group ? undefined : error}
        onChange={(key) => {
          const inGroup = choices.filter((item) => item.abonnement.key === key);
          onChange({
            ...form,
            abonnementGroup: key,
            abonnementKey: inGroup.length === 1 ? inGroup[0].key : '',
          });
        }}
      >
        <option value="">{t('Choisir un abonnement…')}</option>
        {ABONNEMENTS.map((abonnement) => (
          <option key={abonnement.key} value={abonnement.key}>
            {t(abonnement.title)}
          </option>
        ))}
      </SelectField>
      <SelectField
        id={`${base}-sessions`}
        label={t('Séances *')}
        value={form.abonnementKey}
        error={group ? error : undefined}
        disabled={!group}
        onChange={(abonnementKey) => onChange({ ...form, abonnementKey })}
      >
        <option value="">{t('Choisir les séances…')}</option>
        {options.map((item) => {
          const part = item.name.split(' · ')[1];
          return (
            <option key={item.key} value={item.key}>
              {`${part ? `${t(part)} · ` : ''}${t('{n} séances', { n: item.sessions })} × ${formatDuration(item.durationMinutes)} — ${formatPrice(item.priceCents)}`}
            </option>
          );
        })}
      </SelectField>
    </>
  );
}

/**
 * « Valable jusqu’au »: the date (and « · 6 mois » while it is the
 * default), « Changer » opens a calendar under it; « 6 mois à partir
 * d’aujourd’hui » puts the default back. Escape or a click outside closes.
 */
function ValidUntilField({ form, today, error, onChange }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const panelId = useId();
  const labelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex flex-col gap-0.5">
      <p id={labelId} className={FIELD_LABEL}>
        {t('Valable jusqu’au')}
      </p>
      <div
        className={`flex items-center gap-2 border-b py-2 ${error ? 'border-error' : 'border-black/20'}`}
      >
        <p className="font-montserrat text-body min-w-0 flex-1 text-gray-900">
          {form.validUntil
            ? formatLocalDate(form.validUntil, {
                year: true,
                weekday: undefined,
              })
            : '—'}
          {form.validUntilEdited ? null : (
            <span className="text-xs text-gray-200">
              {' '}
              {t('· {n} mois', { n: DEFAULT_VALIDITY_MONTHS })}
            </span>
          )}
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-describedby={labelId}
          onClick={() => setOpen((current) => !current)}
          className={LINK_BUTTON}
        >
          {open ? t('Fermer') : t('Changer')}
        </button>
      </div>
      {error ? (
        <p role="alert" className={`${FIELD_MESSAGE} text-error`}>
          {error}
        </p>
      ) : null}
      {open ? (
        <div
          id={panelId}
          className="absolute top-full right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-[20px] shadow-[0_12px_32px_0_rgba(28,26,20,0.14)] [&>div]:max-w-none [&>div]:rounded-[20px] [&>div]:border-0"
        >
          <DatePicker
            value={form.validUntil}
            today={today}
            min={form.issuedOn || undefined}
            label={t('Valable jusqu’au')}
            onChange={(date) => {
              onChange({ ...form, validUntil: date, validUntilEdited: true });
              setOpen(false);
            }}
            footer={
              <button
                type="button"
                onClick={() => {
                  onChange(withDefaultValidity(form));
                  setOpen(false);
                }}
                className="font-montserrat hover:text-third-200 focus-visible:outline-third-200 mx-auto text-xs font-medium tracking-[0.05em] text-gray-900 uppercase underline underline-offset-2 focus-visible:outline-2"
              >
                {t('{n} mois à partir d’aujourd’hui', {
                  n: DEFAULT_VALIDITY_MONTHS,
                })}
              </button>
            }
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * « Vérifiez la carte »: what will be sent, « Modifier » back to the form,
 * « Envoyer ». Native <dialog> like ConfirmDialog (Escape closes, the page
 * is inert, focus comes back to the button).
 */
function ReviewDialog({ open, rows, audience, error, retry, onSend, onClose }) {
  const t = useT();
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  useEffect(() => {
    const dialog = dialogRef.current;
    const handleCancel = (event) => {
      event.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[min(32.5rem,calc(100vw-3rem))] max-w-none rounded-[20px] bg-[#fdfdfd] p-0 text-gray-900 shadow-xl backdrop:bg-[rgba(28,25,20,0.6)] sm:rounded-3xl"
    >
      <div className="font-montserrat flex flex-col px-5 py-6">
        <div className="flex items-center gap-4">
          <h2
            id={titleId}
            className="font-faustina text-secondary-900 min-w-0 flex-1 text-[1.625rem] leading-[1.15] sm:text-[1.875rem]"
          >
            {t('Vérifiez la carte')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Fermer')}
            className="focus-visible:outline-third-200 hover:text-third-200 flex size-11 shrink-0 items-center justify-center text-gray-900 focus-visible:outline-2"
          >
            <MaskIcon src="/icons/close.svg" className="size-6" />
          </button>
        </div>
        <p className="mt-2 text-[0.84375rem] leading-[18px] text-gray-800">
          {audience}
        </p>
        <dl className="mt-5 flex flex-col gap-2.5 text-sm leading-[18px]">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-5">
              <dt className="w-[62px] shrink-0 text-gray-200">{label}</dt>
              <dd className="text-secondary-900 min-w-0 flex-1 font-medium break-words">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {error ? (
          <p role="alert" className="text-body-sm text-error mt-5">
            {error}
          </p>
        ) : null}
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            className="font-montserrat text-label hover:border-third-200 hover:text-third-200 focus-visible:outline-third-200 flex h-12 flex-1 items-center justify-center rounded-full border border-gray-900 px-8 font-medium tracking-[0.05em] text-gray-900 uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {t('Modifier la carte')}
          </button>
          <PillButton
            size="sm"
            onClick={onSend}
            className="w-full flex-1 sm:w-auto"
          >
            {retry ? t('Réessayer') : t('Envoyer')}
          </PillButton>
        </div>
      </div>
    </dialog>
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
  const ids = { serial: useId(), amount: useId() };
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

  const review = (event) => {
    event.preventDefault();
    setTouched(true);
    if (hasIssueErrors(validateIssueForm(form, services, t))) {
      focusFirstError(formRef);
      return;
    }
    setConfirming(true);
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
        : t('Carte d’une valeur de {amount}', {
            amount: formatPrice(issueBody(form).amountCents ?? 0),
          });
  const value =
    form.kind === 'service'
      ? formatPrice(service?.priceCents ?? 0)
      : form.kind === 'abonnement'
        ? formatPrice(abonnement?.priceCents ?? 0)
        : formatPrice(issueBody(form).amountCents ?? 0);
  const name = (who) =>
    `${form[who].firstName.trim()} ${form[who].lastName.trim()}`.trim();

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

  const audiences = formAudiences(form);
  const audience =
    audiences.length === 2
      ? t(
          'Après l’envoi, la carte part par e-mail à l’acheteur et au bénéficiaire.'
        )
      : audiences[0] === 'recipient'
        ? t('Après l’envoi, la carte part par e-mail au bénéficiaire.')
        : t('Après l’envoi, la carte part par e-mail à l’acheteur.');

  return (
    <form
      ref={formRef}
      onSubmit={review}
      noValidate
      className="flex flex-col gap-5"
    >
      <PeopleCard form={form} errors={errors} onChange={change} />

      <div className={`${CARD} flex flex-col gap-6 sm:gap-8`}>
        <div className="flex flex-col gap-4">
          <p className={CARD_TITLE}>{t('Sur la carte')}</p>
          <KindTabs
            value={form.kind}
            onChange={(kind) => change({ ...form, kind })}
          />
        </div>
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-8">
          {form.kind === 'service' ? (
            <MassageFields
              sections={sections}
              form={form}
              errors={errors}
              onPrestation={(prestation) =>
                change(withPrestation(form, prestation))
              }
              onService={(serviceId) => change({ ...form, serviceId })}
            />
          ) : form.kind === 'abonnement' ? (
            <AbonnementFields
              form={form}
              error={errors.abonnementKey}
              onChange={change}
            />
          ) : (
            <TextField
              id={ids.amount}
              label={t('Montant, € *')}
              inputMode="decimal"
              placeholder="100"
              autoComplete="off"
              value={form.amount}
              error={errors.amount}
              onChange={(event) =>
                change({ ...form, amount: event.target.value })
              }
            />
          )}
        </div>
      </div>

      <div className={`${CARD} flex flex-col gap-4`}>
        <p className={CARD_TITLE}>{t('Numéro et validité')}</p>
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-8">
          <TextField
            id={ids.serial}
            label={t('N° de la carte')}
            placeholder="CC-2026-0019"
            autoComplete="off"
            value={form.serialNumber}
            error={errors.serialNumber}
            onChange={(event) =>
              change({ ...form, serialNumber: event.target.value })
            }
          />
          <ValidUntilField
            form={form}
            today={today}
            error={errors.validUntil}
            onChange={change}
          />
        </div>
      </div>

      <StickyActions
        active={JSON.stringify(form) !== blank}
        surface
        className="mt-3 flex flex-col gap-3"
      >
        {failure && !confirming ? (
          <div role="alert">
            <Notice tone="error">{issueErrorMessage(failure, t)}</Notice>
          </div>
        ) : null}
        <PillButton
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="disabled:opacity-60 max-sm:w-full sm:min-w-[299px]"
        >
          {pending ? t('Envoi en cours…') : t('Vérifier et envoyer')}
        </PillButton>
      </StickyActions>

      <ReviewDialog
        open={confirming}
        audience={audience}
        rows={[
          [t('N°'), form.serialNumber.trim()],
          [t('Quoi'), gift],
          [t('Valeur'), value],
          [
            t('Valable'),
            `${formatLocalDate(form.issuedOn, { year: true, weekday: undefined })} — ${formatLocalDate(form.validUntil, { year: true, weekday: undefined })}`,
          ],
        ]}
        error={failure ? issueErrorMessage(failure, t) : null}
        retry={Boolean(failure && isRetryable(failure))}
        onSend={send}
        onClose={() => setConfirming(false)}
      />
    </form>
  );
}

/* --- Sent cards ------------------------------------------------------------- */

/** Studio date "2026-12-19" → "19.12.2026" (the list of the mock-up). */
const shortDate = (date) => (date ? date.split('-').reverse().join('.') : '');

/** Figma « Tag »: a card whose e-mail failed. */
function FailedTag() {
  const t = useT();
  return (
    <span className="font-montserrat border-secondary-200 inline-flex h-[22px] items-center rounded-lg border bg-[#fbeaea] px-2 text-[0.6875rem] font-semibold tracking-[0.06em] text-gray-200 uppercase">
      {t('E-mail non envoyé')}
    </span>
  );
}

function CardRow({ card, open, onToggle, onResend }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const gift = useCardGift();
  const panelId = useId();
  const sender =
    senderLabel(card.sender) ??
    (isErased(card) ? t('données effacées') : t('Acheteur non indiqué'));
  const recipient = fullName(card.recipient) ?? t('données effacées');
  const recipientEmail = card.recipient?.email;

  return (
    <div className="font-montserrat border-b border-[#f0ebe4]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="hover:bg-secondary-50 focus-visible:outline-third-200 flex w-full flex-col gap-2 py-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      >
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-[0.90625rem] leading-[18px] font-medium text-gray-200">
              {t('N° {serial}', { serial: card.serialNumber })} {gift(card)}
            </span>
            {hasFailedEmail(card) ? <FailedTag /> : null}
          </span>
          <span className="text-[0.78125rem] leading-[15px] break-words text-gray-200">
            {`${sender} → ${recipient}`}
            {recipientEmail ? ` · ${recipientEmail}` : ''}
          </span>
        </span>
        <span className="flex shrink-0 items-baseline justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5">
          <span className="text-[0.78125rem] leading-[15px] text-gray-800">
            {shortDate(card.issuedOn)}
          </span>
          <span className="text-[0.65625rem] leading-[13px] text-gray-200">
            {t('valable jusqu’au {date}', { date: shortDate(card.validUntil) })}
          </span>
        </span>
      </button>
      {open ? (
        <div
          id={panelId}
          className="flex flex-col gap-4 pb-5 sm:flex-row sm:items-end sm:justify-between"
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
          {card.recipient?.email || card.sender?.email ? (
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
  // Who has an address: both, or only one of them.
  const two = Boolean(card?.emails?.sender && card?.emails?.recipient);
  const only = card?.emails?.recipient ? 'recipient' : 'sender';
  const failed = card
    ? emailRows(card).filter((row) => row.status === 'failed')
    : [];
  const initial = !two ? only : failed.length === 1 ? failed[0].who : 'both';
  const [to, setTo] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [intent] = useState(() => createBlockIntent());
  const busy = useRef(false);

  const confirm = async () => {
    if (!card || busy.current) return;
    const body = { to: two ? to : only };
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
            email: card?.[only]?.email ?? '',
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
      className="font-montserrat flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#f0ebe4] py-4"
    >
      <span className="text-[0.90625rem] leading-[18px] font-medium text-gray-900">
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

/** Round page buttons: ‹ 1 2 › (the current page dark). */
function Pager({ page, pages, onPage }) {
  const t = useT();
  const arrow =
    'flex size-[38px] items-center justify-center rounded-full border border-[#e3d8c6] text-gray-900 hover:border-third-200 focus-visible:outline-2 focus-visible:outline-third-200 disabled:opacity-40';
  return (
    <nav
      aria-label={t('Pages')}
      className="font-montserrat flex items-center justify-center gap-1.5 pt-2"
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        aria-label={t('Page précédente')}
        className={arrow}
      >
        <Chevron className="size-4 rotate-90" />
      </button>
      {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
        <button
          key={number}
          type="button"
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onPage(number)}
          className={`focus-visible:outline-third-200 flex size-[38px] items-center justify-center rounded-full text-[0.8125rem] focus-visible:outline-2 ${
            number === page
              ? 'bg-secondary-900 text-[#fdfdfd]'
              : 'hover:text-third-200 text-gray-900'
          }`}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
        aria-label={t('Page suivante')}
        className={arrow}
      >
        <Chevron className="size-4 -rotate-90" />
      </button>
    </nav>
  );
}

/** Figma « Порожній стан »: dashed cream box, gift icon. */
function EmptyCards() {
  const t = useT();
  return (
    <div className="border-secondary-200 flex flex-col items-center rounded-3xl border border-dashed bg-[#f7f3ee] px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-3xl bg-[#fdfdfd]">
        <MaskIcon src="/icons/gift.svg" className="text-third-200 size-5" />
      </span>
      <p className="font-faustina text-secondary-900 mt-3.5 text-[1.375rem] leading-[26px]">
        {t('Aucune carte envoyée pour le moment')}
      </p>
      <p className="font-montserrat mt-1.5 max-w-[420px] text-[0.84375rem] leading-[18px] text-gray-800">
        {t('Toutes les cartes que vous enverrez apparaîtront ici.')}
      </p>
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
  let range = null;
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
    const size = data.pageSize || 1;
    const pages = Math.max(1, Math.ceil(data.total / size));
    if (data.total > 0) {
      const first = (data.page - 1) * size + 1;
      range = t('{first}–{last} sur {total}', {
        first,
        last: first + data.giftCards.length - 1,
        total: data.total,
      });
    }
    body =
      data.giftCards.length || sending ? (
        <div className="flex flex-col gap-6">
          <ul className="flex flex-col">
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
            <Pager page={data.page} pages={pages} onPage={setPage} />
          ) : null}
        </div>
      ) : (
        <EmptyCards />
      );
  }

  return (
    <section aria-labelledby="cartes-envoyees" className="flex flex-col gap-4">
      <div className="font-montserrat flex items-baseline justify-between gap-4">
        <h2
          id="cartes-envoyees"
          className="text-xs leading-[15px] font-semibold tracking-[0.12em] text-gray-800 uppercase"
        >
          {t('Cartes envoyées')}
        </h2>
        {range ? (
          <p className="text-xs leading-[15px] text-gray-200">{range}</p>
        ) : null}
      </div>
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
    <div className="flex flex-col gap-16">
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
          <GiftCardTabs current="envoyer" enabled={status === 'admin'} />
          <IssuedCards enabled={status === 'admin'} controller={controller} />
        </div>
      )}
    </AdminShell>
  );
}
