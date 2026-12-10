'use client';

import { useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { useAuthSession } from '@/components/auth/AuthProvider';
import { Link, useFormat, useRouter, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import BookingReadiness from '@/components/booking/BookingReadiness';
import BookingSteps from '@/components/booking/BookingSteps';
import PriceTag from '@/components/booking/PriceTag';
import SeasonalOffers from '@/components/booking/SeasonalOffers';
import SlotPicker from '@/components/booking/SlotPicker';
import Notice from '@/components/ui/Notice';
import PillButton from '@/components/ui/PillButton';
import { validatorFor } from '@/lib/api/contract';
import { currentProfile } from '@/lib/auth/session';
import { saleAt } from '@/lib/booking/catalog';
import {
  afterBookingError,
  bookingAccount,
  createBookingIntent,
  missingSteps,
} from '@/lib/booking/flow';
import {
  bookingErrorMessage,
  errorReference,
  isRetryable,
} from '@/lib/booking/labels';
import { localDateOf } from '@/lib/format';

const DETAILS_STEP = 'coordonnees';
// The session is gone: the next step is to sign in again, keeping the time.
const SESSION_ERRORS = new Set([
  'AUTH_REQUIRED',
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'SESSION_REVOKED',
]);

/** "mar. 24 nov." — fits the mobile bar. */
function shortDate(startsAt, { formatMonthShort, formatWeekday }) {
  const date = localDateOf(startsAt);
  const weekday = formatWeekday(date, 'short');
  return `${weekday} ${Number(date.slice(8))} ${formatMonthShort(date)}`;
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
      className="text-primary-300 mt-0.5 size-4 shrink-0"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

/** Calendar tile + "Mardi · 10:45–11:45" for the chosen start. */
function SlotSummary({ startsAt, durationMinutes }) {
  const { formatLocalDate, formatMonthShort, formatTime } = useFormat();
  const date = localDateOf(startsAt);
  const end = new Date(Date.parse(startsAt) + durationMinutes * 60_000);
  const label = formatLocalDate(date, { weekday: 'long' });
  return (
    <div className="bg-secondary-50 flex items-center gap-4 rounded-2xl p-4">
      <div className="bg-third-900 text-cream flex h-[3.75rem] w-14 shrink-0 flex-col items-center justify-center rounded-xl">
        <span className="text-primary-100 text-[0.6875rem] tracking-wider uppercase">
          {formatMonthShort(date)}
        </span>
        <span className="font-faustina text-2xl leading-none">
          {Number(date.slice(8))}
        </span>
      </div>
      <p className="font-montserrat text-body font-semibold text-gray-900 first-letter:uppercase">
        {label}
        <span className="block font-normal text-gray-800">
          {formatTime(startsAt)} – {formatTime(end)}
        </span>
      </p>
    </div>
  );
}

/**
 * Steps 2 and 3 of the booking (docs/booking.md §5–6), on one page:
 * - step 2: pick a time (public availability);
 * - step 3: only what `bookingReadiness.blockers` says is missing, inline
 *   (account, name and phone, email link). Sign-in comes back here with the
 *   chosen time (`?creneau=`) and the step (`?etape=coordonnees`);
 * - one Idempotency-Key per intent (service + time): a retry after an
 *   unknown outcome reuses it, so the server never books twice; a new
 *   choice gets a new key (lib/booking/flow.js, tested there);
 * - price and end are decided by the server; the booking is confirmed at
 *   once, then the confirmation page is shown.
 */
export default function BookingPanel({ service, intro }) {
  const t = useT();
  const format = useFormat();
  const { formatDuration, formatTime } = format;
  const { enabled, controller, state, status } = useAuthSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [slot, setSlot] = useState(() => {
    const startsAt = searchParams.get('creneau');
    return startsAt && !Number.isNaN(Date.parse(startsAt))
      ? { startsAt }
      : null;
  });
  const [stage, setStage] = useState(() =>
    slot && searchParams.get('etape') === DETAILS_STEP ? 'details' : 'time'
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const intent = useRef(null);
  intent.current ??= createBookingIntent();
  const busyRef = useRef(false);
  const topRef = useRef(null);

  const view = currentProfile(state);
  const blockers = view?.bookingReadiness?.blockers ?? null;
  const base = `/reserver/${service.id}`;
  const returnTo = slot
    ? `${base}?creneau=${encodeURIComponent(slot.startsAt)}&etape=${DETAILS_STEP}`
    : base;

  const goTo = (next) => {
    setStage(next);
    setError(null);
    topRef.current?.scrollIntoView({ block: 'start' });
    topRef.current?.focus({ preventScroll: true });
  };

  const choose = (next) => {
    setSlot(next);
    setError(null);
  };

  const book = async () => {
    if (!slot || busyRef.current) return;
    busyRef.current = true;
    setPending(true);
    setError(null);
    try {
      const { booking } = await controller.api('/api/bookings', {
        method: 'POST',
        headers: {
          'Idempotency-Key': intent.current.keyFor(service.id, slot.startsAt),
        },
        body: { serviceId: service.id, startsAt: slot.startsAt },
        validate: validatorFor('booking'),
      });
      router.push(`/compte/reservations/${booking.id}?confirmee=1`);
      return; // keep the button disabled while leaving
    } catch (caught) {
      setError(caught);
      const next = afterBookingError(caught);
      if (next.backToTimes) {
        // The message stays above the refreshed times.
        setSlot(null);
        setStage('time');
        setRefreshKey((value) => value + 1);
      }
      if (next.resyncProfile) controller.retry();
      // A definite refusal ends this intent: the next try is a new one.
      if (!next.keepIntent) intent.current.end();
    }
    busyRef.current = false;
    setPending(false);
  };

  // What the account allows, from the server profile only.
  const account = bookingAccount({
    enabled,
    status,
    blockers,
    profileStatus: state.profile.status,
  });
  const missing = missingSteps(blockers);

  const confirmButton = ({
    className = '',
    size = 'md',
    label = null,
  } = {}) => (
    <PillButton
      onClick={book}
      size={size}
      disabled={!slot || pending || error?.code === 'SERVICE_NOT_BOOKABLE'}
      aria-busy={pending}
      className={`disabled:opacity-60 ${className || 'w-full'}`}
    >
      {pending
        ? t('Réservation…')
        : error && isRetryable(error)
          ? t('Réessayer')
          : (label ?? t('Confirmer la réservation'))}
    </PillButton>
  );

  // The main action of the current stage (aside and mobile bar).
  let action = null;
  if (account === 'off') {
    action = (
      <Notice>
        {t(
          'La réservation en ligne n’est pas encore disponible. Vous pouvez réserver par la page de rendez-vous.'
        )}
      </Notice>
    );
  } else if (account === 'unavailable' || account === 'error') {
    action = (
      <div className="flex flex-col gap-3">
        <Notice tone="error">
          {account === 'unavailable'
            ? t('Le service de connexion est momentanément indisponible.')
            : t('Votre profil n’a pas pu être chargé.')}
        </Notice>
        <PillButton
          variant="outline"
          tone="dark"
          onClick={() => controller.retry()}
          className="w-full"
        >
          {t('Réessayer')}
        </PillButton>
      </div>
    );
  } else if (!slot) {
    action = (
      <button
        type="button"
        disabled
        className="rounded-pill font-montserrat text-label bg-secondary-100 min-h-[54px] w-full font-medium text-gray-800 uppercase"
      >
        {t('Choisissez un horaire')}
      </button>
    );
  } else if (account === 'ready') {
    action = confirmButton();
  } else if (stage === 'time') {
    action = (
      <PillButton
        onClick={() => goTo('details')}
        disabled={account === 'loading'}
        className="w-full disabled:opacity-60"
      >
        {t('Continuer')}
      </PillButton>
    );
  } else {
    action = (
      <p className="font-montserrat text-body-sm text-gray-800">
        {account === 'loading'
          ? t('Chargement de votre compte…')
          : t('Complétez les étapes ci-contre pour confirmer.')}
      </p>
    );
  }

  // Mobile: the summary and the next action stay at hand at the bottom.
  const showMobileBar =
    Boolean(slot) &&
    (account === 'ready' ||
      (stage === 'time' && (account === 'missing' || account === 'loading')));
  const errorNotice = error ? (
    <div role="alert">
      <Notice tone="error">
        {bookingErrorMessage(error, t)}
        {errorReference(error, t) ? (
          <span className="mt-1 block text-xs">{errorReference(error, t)}</span>
        ) : null}
        {SESSION_ERRORS.has(error.code) ? (
          <Link
            href={`/connexion?retour=${encodeURIComponent(returnTo)}`}
            className="mt-2 block font-medium underline underline-offset-4"
          >
            {t('Se reconnecter')}
          </Link>
        ) : null}
      </Notice>
    </div>
  ) : null;

  return (
    <div
      className={`flex flex-col gap-8 ${showMobileBar ? 'pb-28 xl:pb-0' : ''}`}
    >
      <div
        ref={topRef}
        tabIndex={-1}
        className="scroll-mt-6 focus:outline-none"
      >
        <BookingSteps
          current={stage === 'details' ? 3 : 2}
          links={['/reserver']}
        />
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-6">
          {stage === 'time' ? (
            <>
              {intro}
              {errorNotice}
              <SeasonalOffers service={service} />
              <SlotPicker
                serviceId={service.id}
                value={slot?.startsAt}
                onChange={choose}
                refreshKey={refreshKey}
              />
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => goTo('time')}
                  className="font-montserrat text-body-sm hover:text-third-200 focus-visible:outline-third-200 flex min-h-11 items-center gap-1.5 self-start text-gray-800 underline-offset-4 hover:underline focus-visible:outline-2"
                >
                  {t('← Changer d’horaire')}
                </button>
                <h2 className="text-section-title text-third-900">
                  {account === 'ready'
                    ? rich(t('Tout est <accent>prêt</accent>'), {
                        accent: (chunks) => (
                          <span className="heading-accent">{chunks}</span>
                        ),
                      })
                    : rich(t('Encore <accent>quelques informations</accent>'), {
                        accent: (chunks) => (
                          <span className="heading-accent">{chunks}</span>
                        ),
                      })}
                </h2>
              </div>
              {errorNotice}
              {account === 'missing' ? (
                <BookingReadiness
                  blockers={missing}
                  view={view}
                  controller={controller}
                  returnTo={returnTo}
                />
              ) : account === 'ready' ? (
                <div className="rounded-panel flex flex-col gap-4 border border-black/10 bg-white p-6">
                  <p className="font-montserrat text-body text-gray-800">
                    {t(
                      'Vérifiez le récapitulatif puis confirmez : le rendez-vous est enregistré immédiatement.'
                    )}
                  </p>
                  {confirmButton({ className: 'w-full sm:w-fit' })}
                </div>
              ) : (
                <p
                  role="status"
                  className="font-montserrat text-body text-gray-800"
                >
                  {t('Chargement de votre compte…')}
                </p>
              )}
            </>
          )}
        </div>

        <aside
          aria-label={t('Votre réservation')}
          className="rounded-panel flex flex-col gap-5 border border-black/10 bg-white p-6 xl:sticky xl:top-6 xl:p-7"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-faustina text-third-900 text-[1.75rem] leading-tight font-medium">
              {t('Votre réservation')}
            </h2>
            {stage === 'details' ? (
              <button
                type="button"
                onClick={() => goTo('time')}
                className="font-montserrat text-body-sm text-third-900 hover:text-third-200 focus-visible:outline-third-200 min-h-11 font-medium underline underline-offset-4 focus-visible:outline-2"
              >
                {t('Modifier')}
              </button>
            ) : null}
          </div>

          <div aria-live="polite">
            {slot ? (
              <SlotSummary
                startsAt={slot.startsAt}
                durationMinutes={service.durationMinutes}
              />
            ) : (
              <p className="bg-secondary-50 font-montserrat text-body-sm rounded-2xl p-4 text-gray-800">
                {t('Aucun horaire choisi')}
              </p>
            )}
          </div>

          <dl className="font-montserrat text-body flex flex-col gap-3">
            <div className="flex justify-between gap-4">
              <dt className="text-gray-800">{t('Soin')}</dt>
              <dd className="text-right text-gray-900">
                {service.name} · {formatDuration(service.durationMinutes)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-black/10 pt-3">
              <dt className="text-gray-800">{t('À régler sur place')}</dt>
              <dd className="font-faustina text-third-900 text-[1.625rem]">
                <PriceTag service={service} at={slot?.startsAt} />
              </dd>
            </div>
            {slot && saleAt(service, slot.startsAt) ? (
              <p className="text-body-sm text-third-900 -mt-1 text-right">
                {t('Offre de saison')}
              </p>
            ) : null}
          </dl>

          {action}

          <ul className="font-montserrat text-body-sm flex flex-col gap-2 text-gray-900">
            <li className="flex gap-2.5">
              <CheckIcon />
              {t('Confirmation immédiate, sans acompte')}
            </li>
            <li className="flex gap-2.5">
              <CheckIcon />
              {t('Report en ligne jusqu’à 2 heures ouvrées avant')}
            </li>
            <li className="flex gap-2.5">
              <CheckIcon />
              {t('Annulation en ligne jusqu’au rendez-vous')}
            </li>
          </ul>
        </aside>
      </div>

      {showMobileBar ? (
        <div className="z-header fixed inset-x-0 bottom-0 flex items-center gap-3 border-t border-black/10 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(26,15,8,0.06)] xl:hidden">
          <p className="font-montserrat text-body-sm min-w-0 flex-1 text-gray-900">
            <span className="block font-semibold first-letter:uppercase">
              {shortDate(slot.startsAt, format)} · {formatTime(slot.startsAt)}
            </span>
            <span className="block text-gray-800">
              {formatDuration(service.durationMinutes)} ·{' '}
              <PriceTag service={service} at={slot.startsAt} />
            </span>
          </p>
          <div className="shrink-0">
            {account === 'ready' ? (
              confirmButton({
                size: 'sm',
                className: 'w-auto',
                label: t('Confirmer'),
              })
            ) : (
              <PillButton
                onClick={() => goTo('details')}
                disabled={account === 'loading'}
                size="sm"
                className="disabled:opacity-60"
              >
                {t('Continuer')}
              </PillButton>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
