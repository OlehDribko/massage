'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Link, useFormat, useServiceName, useT } from '@/i18n/client';
import { usePathname } from 'next/navigation';

import { useAuthSession } from '@/components/auth/AuthProvider';
import PrivacyNote from '@/components/legal/PrivacyNote';
import SuccessCheck from '@/components/booking/SuccessCheck';
import MaskIcon from '@/components/ui/MaskIcon';
import { BUSINESS } from '@/config/site';
import { currentProfile } from '@/lib/auth/session';
import { SERVICE_GROUPS } from '@/content/services';
import { fetchServices } from '@/lib/api/public';
import { buildCatalog } from '@/lib/booking/catalog';
import {
  CONTACT_CHANNELS,
  GIFT_KINDS,
  channelLabel,
  descriptionError,
  giftCardErrorMessage,
  giftBlockerView,
  keepsIdempotencyKey,
  giftDescription,
  messageLimit,
  parseEuroAmount,
  abonnementSoinGroups,
  requestBody,
  soinOptions,
} from '@/lib/giftCards';
import { focusFirstError } from '@/lib/focusFirstError';

export const GIFT_CARD_HASH = '#carte-cadeau';
const RETURN_TO = `/${GIFT_CARD_HASH}`;

const LABEL =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-200 uppercase';
const HINT = 'font-montserrat pt-1 text-xs tracking-[0.01em] text-gray-800';
const INPUT =
  'font-montserrat text-body text-gray-50 focus:border-primary-200 w-full border-b bg-transparent py-2 tracking-[0.01em] placeholder:text-gray-900 focus:outline-none';

/** Pill radios on the dark panel (kind of card, contact channel). */
function pillClass(selected) {
  // Figma « Сума » / « Лікування — вибрано » (876:2409): 44 px, 14 px.
  return `rounded-pill font-montserrat has-focus-visible:outline-primary-200 flex h-11 cursor-pointer items-center border-[0.5px] px-5 text-[14px] leading-normal font-medium tracking-[0.01em] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
    selected
      ? 'border-primary-200 bg-primary-200 text-[#131212]'
      : 'border-gray-100 text-base-white hover:border-primary-200'
  }`;
}

/**
 * The soins that can be offered, from the public catalogue (current
 * prices). `{ state: 'loading' | 'ready' | 'error', groups }`.
 */
function useSoins() {
  const [soins, setSoins] = useState({ state: 'loading', groups: [] });
  useEffect(() => {
    const controller = new AbortController();
    fetchServices({ signal: controller.signal })
      .then((services) => {
        const groups = [
          ...soinOptions(buildCatalog(services, SERVICE_GROUPS)),
          // Packages (abonnements, cures) after the single sessions.
          ...abonnementSoinGroups(),
        ];
        setSoins({ state: groups.length ? 'ready' : 'error', groups });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSoins({ state: 'error', groups: [] });
        }
      });
    return () => controller.abort();
  }, []);
  return soins;
}

function FieldError({ id, children }) {
  return children ? (
    <p id={id} className="font-montserrat text-body-sm text-error pt-1">
      {children}
    </p>
  ) : null;
}

/** Figma « buttons/dark » (870:1950): the action of a readiness step. */
function DarkLink({ href, onClick, children }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="rounded-pill font-montserrat hover:border-primary-200 hover:text-primary-200 focus-visible:outline-primary-200 text-base-white inline-flex min-h-[54px] w-fit items-center border-[0.5px] border-gray-100 px-8 text-[14px] leading-normal font-medium tracking-[0.05em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </Link>
  );
}

const SUBMIT =
  'rounded-pill bg-primary-200 font-montserrat hover:shadow-button-hover focus-visible:outline-primary-200 min-h-[54px] w-full px-10 text-[14px] font-medium tracking-[0.05em] text-[#131212] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60';

/**
 * Figma 876:2529: the contact of the chosen channel, from the profile
 * (shown, never sent), with « Modifier mon profil ».
 */
function ContactBox({ profile, channel, onLeave }) {
  const t = useT();
  if (!channel) return null;
  const email = channel === 'email';
  return (
    <div className="font-montserrat flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-gray-900 p-4 text-[14px] leading-normal tracking-[0.01em]">
      <p className="flex min-w-0 flex-col gap-1">
        <span className="text-gray-200">
          {email ? t('E-mail') : t('Téléphone')}
        </span>
        <span className="text-base-white break-all">
          {email ? profile.email : profile.phone}
        </span>
      </p>
      <Link
        href={`/compte?retour=${encodeURIComponent(RETURN_TO)}#profil`}
        onClick={onLeave}
        className="text-primary-100 hover:text-primary-200 underline"
      >
        {t('Modifier mon profil')}
      </Link>
    </div>
  );
}

/**
 * The request form (docs/frontend-handoff.md §5): amount in euros, an
 * optional message and the preferred way to be contacted. Contacts come
 * from the profile and are not sent. One Idempotency-Key per request the
 * visitor decided to send: an unknown outcome (network, 5xx, busy) is
 * retried with the same key and body, so the studio never gets it twice.
 */
export function RequestForm({
  controller,
  profile,
  onSent,
  onBlocked,
  onLeave,
}) {
  const t = useT();
  const serviceName = useServiceName();
  const { formatDuration, formatPrice } = useFormat();
  const [kind, setKind] = useState('amount');
  const [soinId, setSoinId] = useState('');
  const soins = useSoins();
  const soin =
    kind === 'soin'
      ? (soins.groups
          .flatMap((group) => group.options)
          .find((option) => option.id === soinId) ?? null)
      : null;
  const limit = messageLimit(soin);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [channel, setChannel] = useState('');
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [pending, setPending] = useState(false);
  const intent = useRef(null); // { fingerprint, key }
  const busyRef = useRef(false);
  const ids = {
    amount: useId(),
    soin: useId(),
    description: useId(),
    channel: useId(),
  };

  const keyFor = (body) => {
    const fingerprint = JSON.stringify(body);
    if (intent.current?.fingerprint !== fingerprint) {
      intent.current = { fingerprint, key: crypto.randomUUID() };
    }
    return intent.current.key;
  };

  const formRef = useRef(null);
  const submit = async (event) => {
    event.preventDefault();
    if (busyRef.current) return;
    const parsed =
      kind === 'soin'
        ? soin
          ? { cents: soin.cents }
          : { error: null }
        : parseEuroAmount(amount, t);
    const found = {
      amount: kind === 'amount' ? (parsed.error ?? null) : null,
      soin: kind === 'soin' && !soin ? t('Choisissez le soin à offrir.') : null,
      description:
        description.trim().length > limit
          ? t('{n} caractères maximum.', { n: limit })
          : descriptionError(description, t),
      channel: channel
        ? null
        : t('Choisissez comment vous préférez être contacté.'),
    };
    setErrors(found);
    const first = ['amount', 'soin', 'description', 'channel'].find(
      (f) => found[f]
    );
    if (first) {
      focusFirstError(formRef);
      return;
    }

    const body = requestBody({
      amountCents: parsed.cents,
      description: giftDescription(soin, description),
      channel,
    });
    busyRef.current = true;
    setPending(true);
    setFailure(null);
    try {
      const { giftCardRequest } = await controller.api(
        '/api/gift-card-requests',
        {
          method: 'POST',
          headers: { 'Idempotency-Key': keyFor(body) },
          body,
        }
      );
      intent.current = null;
      onSent(giftCardRequest, soin);
      return;
    } catch (caught) {
      if (!keepsIdempotencyKey(caught)) intent.current = null;
      if (caught?.code === 'GIFT_CARD_REQUEST_NOT_READY') {
        onBlocked(caught.details?.blockers ?? []);
        controller.retry(); // refresh the profile and its readiness
      } else {
        setFailure(caught);
        focusFirstError(formRef);
      }
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  const retryable = failure && keepsIdempotencyKey(failure);

  // Figma 876:2290: 32 px between the groups (kind, fields, contact),
  // 24 px between the fields, 48 px above the button.
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-12"
    >
      <div className="flex flex-col gap-8">
        <fieldset>
          <legend className={`${LABEL} mb-2.5`}>
            {t('Que souhaitez-vous offrir ?')}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {GIFT_KINDS.map((option) => (
              <label
                key={option.value}
                className={pillClass(kind === option.value)}
              >
                <input
                  type="radio"
                  name="kind"
                  value={option.value}
                  checked={kind === option.value}
                  onChange={() => {
                    setKind(option.value);
                    setErrors((e) => ({ ...e, amount: null, soin: null }));
                  }}
                  className="sr-only"
                />
                {t(option.label)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-6">
          {kind === 'soin' ? (
            <div className="flex flex-col gap-0.5">
              <label htmlFor={ids.soin} className={LABEL}>
                {t('Choisissez une prestation *')}
              </label>
              {soins.state === 'error' ? (
                <p className="font-montserrat text-body-sm pt-1 text-gray-200">
                  {t(
                    'La liste des prestations est indisponible pour le moment. Choisissez « Montant » et précisez la prestation dans votre commentaire.'
                  )}
                </p>
              ) : (
                <select
                  id={ids.soin}
                  name="soin"
                  value={soinId}
                  disabled={soins.state === 'loading'}
                  onChange={(event) => {
                    setSoinId(event.target.value);
                    if (errors.soin) setErrors((e) => ({ ...e, soin: null }));
                  }}
                  aria-invalid={errors.soin ? true : undefined}
                  aria-describedby={`${ids.soin}-hint${errors.soin ? ` ${ids.soin}-error` : ''}`}
                  className={`${INPUT} cursor-pointer disabled:cursor-wait ${errors.soin ? 'border-error' : 'border-gray-900'}`}
                >
                  <option value="" className="text-gray-900">
                    {soins.state === 'loading'
                      ? t('Chargement des prestations…')
                      : t('Choisir une prestation')}
                  </option>
                  {soins.groups.map((group) => (
                    <optgroup
                      key={group.name}
                      label={
                        group.abonnement
                          ? t(group.name)
                          : serviceName({
                              id: group.options[0]?.id,
                              name: group.name,
                            })
                      }
                      className="text-gray-900"
                    >
                      {group.options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.abonnement
                            ? `${option.part ? `${t(option.part)} · ` : ''}${formatDuration(option.minutes)} · ${t('{n} séances', { n: option.sessions })}`
                            : formatDuration(option.minutes)}{' '}
                          — {formatPrice(option.cents, option.currency)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
              <p id={`${ids.soin}-hint`} className={HINT}>
                {soin
                  ? t('{soin} : carte à {price} (tarif actuel).', {
                      soin: soin.abonnement
                        ? `${soin.title
                            .split(' — ')[0]
                            .split(' · ')
                            .map((part) => t(part))
                            .join(
                              ' · '
                            )} — ${t('{n} séances', { n: soin.sessions })} × ${formatDuration(soin.minutes)}`
                        : `${serviceName({ id: soin.id, name: soin.title.split(' — ')[0] })} — ${formatDuration(soin.minutes)}`,
                      price: formatPrice(soin.cents, soin.currency),
                    })
                  : t('La carte vaut le prix actuel de la prestation choisie.')}
              </p>
              <FieldError id={`${ids.soin}-error`}>{errors.soin}</FieldError>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              <label htmlFor={ids.amount} className={LABEL}>
                {t('Montant de la carte *')}
              </label>
              <div className="relative">
                <input
                  id={ids.amount}
                  name="amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="80"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    if (errors.amount) {
                      setErrors((e) => ({ ...e, amount: null }));
                    }
                  }}
                  aria-invalid={errors.amount ? true : undefined}
                  aria-describedby={`${ids.amount}-hint${errors.amount ? ` ${ids.amount}-error` : ''}`}
                  className={`${INPUT} pr-8 ${errors.amount ? 'border-error' : 'border-gray-900'}`}
                />
                <span
                  aria-hidden
                  className="font-montserrat text-body absolute top-2 right-0 text-gray-200"
                >
                  €
                </span>
              </div>
              <p id={`${ids.amount}-hint`} className={HINT}>
                {t('Montant libre en euros, par exemple 80 ou 120,50.')}
              </p>
              <FieldError id={`${ids.amount}-error`}>
                {errors.amount}
              </FieldError>
            </div>
          )}

          <div className="flex flex-col gap-0.5">
            <label htmlFor={ids.description} className={LABEL}>
              {t('Commentaire (facultatif)')}
            </label>
            <textarea
              id={ids.description}
              name="description"
              rows={1}
              maxLength={limit}
              placeholder={
                kind === 'soin'
                  ? t('Pour l’anniversaire de ma sœur, un massage relaxant…')
                  : t('Pour l’anniversaire de ma sœur…')
              }
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                if (errors.description) {
                  setErrors((e) => ({ ...e, description: null }));
                }
              }}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={
                errors.description ? `${ids.description}-error` : undefined
              }
              className={`${INPUT} field-sizing-content min-h-10 resize-none ${errors.description ? 'border-error' : 'border-gray-900'}`}
            />
            <p className={`${HINT} text-right`}>
              {description.length}/{limit}
            </p>
            <FieldError id={`${ids.description}-error`}>
              {errors.description}
            </FieldError>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <fieldset
            aria-describedby={
              errors.channel ? `${ids.channel}-error` : undefined
            }
          >
            <legend className={`${LABEL} mb-2.5`}>
              {t('Comment vous contacter ?')}
            </legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {CONTACT_CHANNELS.map((option, index) => (
                <label
                  key={option.value}
                  className={pillClass(channel === option.value)}
                >
                  <input
                    id={index === 0 ? ids.channel : undefined}
                    type="radio"
                    name="channel"
                    value={option.value}
                    checked={channel === option.value}
                    onChange={() => {
                      setChannel(option.value);
                      if (errors.channel) {
                        setErrors((e) => ({ ...e, channel: null }));
                      }
                    }}
                    className="sr-only"
                  />
                  {t(option.label)}
                </label>
              ))}
            </div>
            <FieldError id={`${ids.channel}-error`}>
              {errors.channel}
            </FieldError>
          </fieldset>
          <ContactBox profile={profile} channel={channel} onLeave={onLeave} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div role="alert" className="empty:hidden">
          {failure ? (
            <p className="font-montserrat text-body-sm text-error">
              {giftCardErrorMessage(failure, t)}
            </p>
          ) : null}
        </div>
        <PrivacyNote onDark onLeave={onLeave}>
          {t(
            'Vos données servent uniquement à traiter votre demande de carte cadeau.'
          )}
        </PrivacyNote>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={SUBMIT}
        >
          {pending
            ? t('Envoi…')
            : retryable
              ? t('Réessayer l’envoi')
              : t('Envoyer la demande')}
        </button>
      </div>
    </form>
  );
}

/**
 * Figma « Carte cadeau — demande envoyée » (1006:4954): the success check
 * (on dark), « Demande envoyée », what was asked. The request is recorded —
 * not paid, not issued.
 */
export function Sent({ request, soin, titleId, onAgain }) {
  const t = useT();
  const serviceName = useServiceName();
  const { formatDuration, formatPrice } = useFormat();
  const rows = [
    soin
      ? [
          t('Cadeau'),
          `${serviceName({ id: soin.id, name: soin.title.split(' — ')[0] })} · ${formatDuration(soin.minutes)}`,
        ]
      : null,
    [t('Prix'), formatPrice(request.amountCents)],
    [t('Contact'), channelLabel(request.preferredContactChannel, t)],
  ].filter(Boolean);
  return (
    <div role="status" className="flex flex-col">
      {/* The circle (64 in the 96 frame) lines up with the text. */}
      <div className="pt-8">
        <SuccessCheck onDark className="-ml-4" />
      </div>
      <h2
        id={titleId}
        className="font-faustina pt-3 text-[32px] leading-[1.15] text-gray-50 sm:text-[36px]"
      >
        {t('Demande envoyée')}
      </h2>
      <p className="font-montserrat pt-3.5 text-[14px] leading-normal tracking-[0.01em] text-gray-100">
        {t(
          'Nous vous contacterons pour convenir du paiement et de la remise de la carte.'
        )}
      </p>
      <dl className="font-montserrat mt-7 flex flex-col gap-2 rounded-2xl border border-white/25 px-5 py-4 text-[14px] leading-normal tracking-[0.01em]">
        {rows.map(([key, value]) => (
          <div key={key} className="flex items-start gap-5">
            <dt className="w-16 shrink-0 text-gray-200">{key}</dt>
            <dd className="text-base-white min-w-0 flex-1 break-words">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={onAgain}
        className="font-montserrat text-primary-200 hover:text-primary-100 mt-6 self-start text-[14px] leading-normal tracking-[0.01em] underline"
      >
        {t('Envoyer une autre demande')}
      </button>
    </div>
  );
}

/**
 * Figma «Carte cadeau — modal» (797:1821, mobile 799:1916): a dark panel on
 * the right (full screen on phones). The content follows the backend
 * contract (docs/gift-card-requests.md): only a registered client with a
 * verified email, a name and a phone may send a request; the studio
 * handles it by hand (no online payment, no card code, no WhatsApp
 * integration). Guests and incomplete accounts see what is missing.
 *
 * Opens from any link to #carte-cadeau and when the address carries that
 * hash (also after coming back from sign-in or the profile); native
 * <dialog>: focus stays inside, Escape and the backdrop close it.
 */
export default function GiftCardDrawer({ defaultOpen = false }) {
  const t = useT();
  const dialogRef = useRef(null);
  const pathname = usePathname();
  const { enabled, controller, state, status } = useAuthSession();
  // Mounted by GiftCardLauncher on the first request, already open.
  const [open, setOpen] = useState(defaultOpen);
  const [sent, setSent] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const leavingRef = useRef(false);
  const titleId = useId();
  const leave = () => {
    leavingRef.current = true;
    setOpen(false);
  };

  // Links to #carte-cadeau open the panel (captured before smooth-scroll
  // libraries try to scroll to a missing anchor).
  useEffect(() => {
    const onClick = (event) => {
      const link = event.target.closest?.('a[href$="#carte-cadeau"]');
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // The hash in the address opens it: on arrival and after a client-side
  // navigation back here (sign-in / profile `retour`).
  useEffect(() => {
    const check = () => {
      if (window.location.hash === GIFT_CARD_HASH) setOpen(true);
    };
    const frame = requestAnimationFrame(check);
    window.addEventListener('hashchange', check);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', check);
    };
  }, [pathname]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) leavingRef.current = false;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const close = () => {
    setOpen(false);
    // Leaving through a link (sign-in, profile): the navigation replaces
    // the address itself; touching history now would cancel it.
    if (leavingRef.current) return;
    if (window.location.hash === GIFT_CARD_HASH) {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search
      );
    }
  };

  const view = currentProfile(state);
  const readiness = view?.bookingReadiness ?? null;
  // A server refusal wins until the profile says the account is ready.
  const blockers = readiness?.ready ? null : (blocked ?? readiness?.blockers);

  let content;
  // A step the visitor must take first (Figma « Carte Cadeau »: guest,
  // incomplete profile, admin): its text under the title, one action.
  let step = null;
  if (!enabled || status === 'unavailable') {
    content = (
      <p className="font-montserrat text-body text-gray-100">
        {t(
          'La demande en ligne est momentanément indisponible. Contactez-nous directement (coordonnées ci-dessous).'
        )}
      </p>
    );
  } else if (sent) {
    content = (
      <Sent
        request={sent.request}
        soin={sent.soin}
        titleId={titleId}
        onAgain={() => setSent(null)}
      />
    );
  } else if (status === 'guest') {
    step = giftBlockerView(['anonymous_session'], { returnTo: RETURN_TO, t });
  } else if (!view) {
    content =
      state.profile.status === 'error' ? (
        <div className="flex flex-col gap-4">
          <p className="font-montserrat text-body text-gray-100">
            {t('Votre profil n’a pas pu être chargé.')}
          </p>
          <button
            type="button"
            onClick={() => controller.retry()}
            className="font-montserrat text-body-sm text-primary-200 self-start underline underline-offset-4"
          >
            {t('Réessayer')}
          </button>
        </div>
      ) : (
        <p role="status" className="font-montserrat text-body text-gray-100">
          {t('Chargement de votre compte…')}
        </p>
      );
  } else if (blockers?.length) {
    step = giftBlockerView(blockers, { returnTo: RETURN_TO, t });
  } else {
    content = (
      <RequestForm
        controller={controller}
        profile={view.profile}
        onSent={(request, soin) => {
          setBlocked(null);
          setSent({ request, soin });
        }}
        onBlocked={setBlocked}
        onLeave={leave}
      />
    );
  }

  if (step) {
    content = step.href ? (
      <DarkLink href={step.href} onClick={leave}>
        {step.action}
      </DarkLink>
    ) : null;
  }
  const form =
    !step && !sent && Boolean(view) && enabled && status !== 'unavailable';
  const intro = form
    ? {
        title: t('Demandez une carte cadeau'),
        text: t(
          'Choisissez un montant ou une prestation et envoyez votre demande. Nous vous contacterons pour finaliser la commande.'
        ),
      }
    : { title: t('Offrez une carte cadeau'), text: step?.text ?? null };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={close}
      onClick={(event) => {
        // A click on the backdrop (outside the panel) closes it.
        if (event.target === dialogRef.current) close();
      }}
      data-lenis-prevent
      className="gift-drawer bg-secondary-900 m-0 mt-auto h-[calc(100dvh-42px)] max-h-none w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[20px] p-0 text-gray-100 backdrop:bg-[rgba(28,25,20,0.6)] sm:m-auto sm:h-auto sm:max-h-[calc(100dvh-80px)] sm:w-[545px] sm:rounded-none lg:m-0 lg:ml-auto lg:h-dvh lg:max-h-none"
    >
      <div className="relative flex min-h-full flex-col justify-between gap-12 px-4 pt-16 pb-8 sm:px-12 sm:pt-24 sm:pb-12">
        {/* Mobile sheet handle (decorative: Escape, the backdrop and the
            close button dismiss it). */}
        <span
          aria-hidden
          className="absolute top-1 left-1/2 h-[5px] w-9 -translate-x-1/2 rounded-full bg-white/25 sm:hidden"
        />
        <button
          type="button"
          onClick={close}
          aria-label={t('Fermer')}
          className="hover:text-base-white focus-visible:outline-primary-200 absolute top-3 right-4 flex size-11 items-center justify-center text-gray-800 transition-colors focus-visible:outline-2 sm:top-10 sm:right-10"
        >
          <MaskIcon src="/icons/close-modal.svg" className="size-7" />
        </button>

        <div
          className={`flex flex-col ${step ? 'gap-10 sm:gap-[60px]' : sent ? 'gap-0' : 'gap-8'}`}
        >
          {/* Figma 876:2294: eyebrow, 20 px, title, 16 px, text. The
              success view carries its own title under the check. */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-5">
              <p className="font-montserrat text-third-200 flex items-center gap-4 text-[11px] font-medium tracking-[0.2em] uppercase">
                {t('Carte cadeau')}
                <span aria-hidden className="bg-third-200 h-px w-[54px]" />
              </p>
              {sent ? null : (
                <h2
                  id={titleId}
                  className="font-faustina text-[32px] leading-[1.15] text-gray-50 sm:text-[36px]"
                >
                  {intro.title}
                </h2>
              )}
            </div>
            {intro.text && !sent ? (
              <p className="font-montserrat text-[14px] leading-normal tracking-[0.01em] text-gray-100">
                {intro.text}
              </p>
            ) : null}
          </div>

          {content}
        </div>

        <div className="flex flex-col gap-5 border-t border-white/10 pt-5">
          <p className="font-montserrat text-xs tracking-[0.01em] text-gray-800 uppercase">
            {t('Ou directement')}
          </p>
          <div className="flex flex-col gap-2">
            <p className="font-montserrat text-primary-200 flex flex-wrap gap-x-6 gap-y-1 text-base">
              <a
                href={`tel:${BUSINESS.phone.e164}`}
                className="hover:text-primary-100"
              >
                {BUSINESS.phone.display}
              </a>
              <a
                href={`mailto:${BUSINESS.email}`}
                className="hover:text-primary-100 break-all"
              >
                {BUSINESS.email}
              </a>
            </p>
            <p className="font-montserrat text-primary-200 flex gap-5 text-sm">
              <a
                href={BUSINESS.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary-100 underline underline-offset-4"
              >
                Instagram
              </a>
              <a
                href={BUSINESS.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary-100 underline underline-offset-4"
              >
                Facebook
              </a>
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
