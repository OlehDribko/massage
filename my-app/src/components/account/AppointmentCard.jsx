'use client';

import { useSyncExternalStore } from 'react';

import { BUSINESS, SITE } from '@/config/site';
import { useFormat, useServiceName, useT } from '@/i18n/client';
import { addressLine, googleCalendarUrl } from '@/lib/booking/calendar';
import { bookingRegularPrice } from '@/lib/booking/catalog';
import { lastEvent, mapsUrl, rescheduleUntil } from '@/lib/booking/myBookings';

const STUDIO = { name: SITE.name, address: BUSINESS.address };
export const STUDIO_ADDRESS = addressLine(BUSINESS.address);

const noopSubscribe = () => () => {};

/** Directions link for this device (Apple Maps on iOS, else Google Maps). */
export function useMapsUrl() {
  return useSyncExternalStore(
    noopSubscribe,
    () =>
      mapsUrl(STUDIO_ADDRESS, {
        userAgent: navigator.userAgent,
        touchPoints: navigator.maxTouchPoints,
      }),
    () => mapsUrl(STUDIO_ADDRESS)
  );
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * « Неділя, 22 листопада 2026 · 09:45 » in the studio time zone, and the
 * other texts of a booking used by the cards and rows.
 */
export function useBookingTexts() {
  const t = useT();
  const serviceName = useServiceName();
  const {
    formatDuration,
    formatLocalDate,
    formatPrice,
    formatTime,
    formatWeekday,
    localDateOf,
  } = useFormat();
  const when = (instant) => {
    const day = localDateOf(instant);
    return `${capitalize(formatWeekday(day))}, ${formatLocalDate(day, { weekday: undefined })} ${day.slice(0, 4)} · ${formatTime(instant)}`;
  };
  return {
    when,
    service: (booking) => serviceName(booking.service) ?? '',
    duration: (booking) =>
      t('{duration}, jusqu’à {time}', {
        duration: formatDuration(booking.service.durationMinutes),
        time: formatTime(booking.endsAt),
      }),
    // A booking made during an offer keeps its price: the regular one
    // is named next to it (« au lieu de »).
    price: (booking) => {
      const price = formatPrice(
        booking.service.priceCents,
        booking.service.currency
      );
      const regular = bookingRegularPrice(booking.service);
      return regular === null
        ? price
        : t('{price} (offre de saison, au lieu de {regular})', {
            price,
            regular: formatPrice(regular, booking.service.currency),
          });
    },
    summary: (booking) =>
      [
        serviceName(booking.service),
        formatDuration(booking.service.durationMinutes),
        formatPrice(booking.service.priceCents, booking.service.currency),
      ].join(' · '),
    /** { today, date: « 23 листопада », time } of a limit. */
    deadline: (instant) => {
      const day = localDateOf(instant);
      return {
        today: day === localDateOf(new Date().toISOString()),
        date: formatLocalDate(day, { weekday: undefined }),
        time: formatTime(instant),
      };
    },
    // « 21.11.2026 о 12:43 ».
    created: (instant) =>
      t('{date} à {time}', {
        date: localDateOf(instant).split('-').reverse().join('.'),
        time: formatTime(instant),
      }),
  };
}

/** Figma icons (one colour each, as drawn). */
export function Icon({ name, size = 20, className = '' }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Figma icon
    <img
      src={`/icons/account/${name}.svg`}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Figma « Meta / Event »: the last change under a card. */
export function MetaEvent({ booking, className = '' }) {
  const t = useT();
  const texts = useBookingTexts();
  const event = lastEvent(booking);
  const label =
    event.type === 'rescheduled'
      ? t('Déplacé le {date}', { date: texts.created(event.at) })
      : event.type === 'cancelled'
        ? t('Annulé le {date}', { date: texts.created(event.at) })
        : t('Créé le {date}', { date: texts.created(event.at) });
  return (
    <p
      className={`font-montserrat flex items-center gap-2 text-xs leading-normal tracking-[0.01em] text-gray-800 ${className}`}
    >
      <Icon name="event-check" size={16} />
      {label}
    </p>
  );
}

/**
 * Less than 2 working hours before the visit: no online move or cancel
 * (owner's decision 2026-12-11). The client is asked to write rather than
 * call: e-mail and SMS are the buttons, the phone number is plain text.
 */
function ChangeClosed({ when }) {
  const t = useT();
  const subject = t('Mon rendez-vous du {when}', { when });
  const body = t(
    'Bonjour, je vous écris au sujet de mon rendez-vous du {when}.',
    {
      when,
    }
  );
  return (
    <div className="pt-2.5">
      <div className="flex flex-col gap-3 border-t border-black/10 pt-5">
        <p className="text-body font-semibold tracking-[0.01em] text-gray-900">
          {t(
            'Il reste moins de 2 heures ouvrées avant votre séance : le report et l’annulation en ligne ne sont plus possibles.'
          )}
        </p>
        <p className="text-body-sm tracking-[0.01em] text-gray-900">
          {t(
            'Écrivez-moi de préférence par e-mail ou SMS, je vous réponds dès que possible.'
          )}
        </p>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <a
            href={`mailto:${BUSINESS.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
            className={contactButton}
          >
            {t('Écrire un e-mail')}
          </a>
          <a
            href={`sms:${BUSINESS.phone.e164}?body=${encodeURIComponent(body)}`}
            className={contactButton}
          >
            {t('Envoyer un SMS')}
          </a>
        </div>
        <p className="text-body-sm flex flex-col gap-1 tracking-[0.01em] text-gray-900">
          <span>{t('E-mail : {email}', { email: BUSINESS.email })}</span>
          <span>
            {t('Téléphone : {phone}', { phone: BUSINESS.phone.display })}
          </span>
        </p>
      </div>
    </div>
  );
}

const contactButton =
  'rounded-pill hover:border-third-200 hover:text-third-200 focus-visible:outline-third-200 inline-flex h-11 items-center justify-center border-[0.5px] border-gray-900 px-6 text-[0.875rem] leading-normal font-medium tracking-[0.05em] whitespace-nowrap text-gray-900 uppercase focus-visible:outline-2 focus-visible:outline-offset-2';

const textAction =
  'font-montserrat inline-flex min-h-10 items-center px-3 py-2 text-[0.875rem] leading-normal font-medium tracking-[0.05em] whitespace-nowrap text-gray-900 uppercase underline decoration-[1.2px] underline-offset-[5px] hover:text-third-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-third-200';

/**
 * Figma « Appointment card » (948:2966): date, service, address with the
 * map link, duration and price; for an active booking the actions
 * (calendar, move, cancel) and when online moving ends. `onCollapse`: the
 * card of an opened « Наступні записи » row (chevron up).
 */
export default function AppointmentCard({
  booking,
  onMove,
  onCancel,
  onCollapse,
  headingLevel = 'h3',
  id,
}) {
  const t = useT();
  const texts = useBookingTexts();
  const serviceName = useServiceName();
  const directions = useMapsUrl();
  const Heading = headingLevel;
  const until = rescheduleUntil(booking);
  const canMove = booking.allowedActions?.reschedule;
  const canCancel = booking.allowedActions?.cancel;
  const active = booking.status === 'confirmed' && booking.phase === 'upcoming';

  return (
    <article
      id={id}
      className="border-secondary-200 bg-secondary-100 font-montserrat flex w-full flex-col gap-3.5 rounded-[20px] border px-5 py-6 sm:rounded-3xl sm:px-8 sm:py-7"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-4">
          <Heading className="font-faustina text-secondary-900 text-[1.5rem] leading-[1.15] font-normal sm:text-[2.125rem]">
            {texts.when(booking.startsAt)}
          </Heading>
          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              aria-expanded="true"
              aria-label={t('Replier')}
              className="focus-visible:outline-third-200 -mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2"
            >
              <Icon name="chevron-up" />
            </button>
          ) : null}
        </div>
        <p className="text-secondary-900 text-base leading-[1.3] font-semibold sm:text-xl">
          {serviceName(booking.service)}
        </p>
      </div>

      <p className="text-body flex flex-wrap items-center gap-x-2.5 gap-y-1 tracking-[0.01em] text-gray-900">
        <Icon name="location" />
        <span>{STUDIO_ADDRESS}</span>
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-300 hover:text-third-200 font-semibold underline underline-offset-2"
        >
          {t('Carte')}
          <span className="sr-only">
            {' '}
            — {t('itinéraire vers le cabinet')} {t(' (nouvelle fenêtre)')}
          </span>
        </a>
      </p>

      <div className="text-body flex flex-col gap-2 tracking-[0.01em] text-gray-900 sm:flex-row sm:items-center sm:gap-2.5">
        <p className="flex items-center gap-2.5">
          <Icon name="timer" />
          {texts.duration(booking)}
        </p>
        <Icon name="dot" size={4} className="hidden sm:block" />
        <p className="flex items-center gap-2.5">
          <Icon name="money" />
          {t('{price} · règlement au cabinet', { price: texts.price(booking) })}
        </p>
      </div>

      {active && !canMove && !canCancel && until ? (
        <ChangeClosed when={texts.when(booking.startsAt)} />
      ) : null}

      {active && (canMove || canCancel) ? (
        <div className="pt-2.5">
          <div className="flex flex-col gap-3 border-t border-black/10 pt-5">
            {/* Phone: stacked. Tablet: the calendar button, then the text
                actions (left, they wrap). From lg (1024): one row. */}
            <div className="flex flex-col items-stretch gap-3 sm:items-start lg:flex-row lg:items-center lg:justify-between">
              <a
                href={googleCalendarUrl(
                  {
                    ...booking,
                    service: {
                      ...booking.service,
                      name: serviceName(booking.service),
                    },
                  },
                  STUDIO,
                  t
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-pill hover:border-third-200 hover:text-third-200 focus-visible:outline-third-200 inline-flex h-11 items-center justify-center border-[0.5px] border-gray-900 px-6 text-[0.875rem] leading-normal font-medium tracking-[0.05em] whitespace-nowrap text-gray-900 uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t('Ajouter au calendrier')}
                <span className="sr-only"> {t(' (nouvelle fenêtre)')}</span>
              </a>
              <div className="flex flex-col items-center gap-1 sm:-ml-3 sm:flex-row sm:flex-wrap sm:gap-x-4 lg:ml-0">
                {canMove ? (
                  <button type="button" onClick={onMove} className={textAction}>
                    {t('Déplacer le rendez-vous')}
                  </button>
                ) : null}
                {canCancel ? (
                  <button
                    type="button"
                    onClick={onCancel}
                    className={textAction}
                  >
                    {t('Annuler le rendez-vous')}
                  </button>
                ) : null}
              </div>
            </div>
            {/* The limit comes from the API (2 working hours before); an
                older answer without it shows no limit line. */}
            {canMove && !until ? null : (
              <p className="text-body-sm text-center tracking-[0.01em] text-gray-900 sm:text-left">
                {canMove
                  ? texts.deadline(until).today
                    ? t(
                        'Vous pouvez déplacer ou annuler ce rendez-vous en ligne jusqu’à aujourd’hui, {time}.',
                        texts.deadline(until)
                      )
                    : t(
                        'Vous pouvez déplacer ou annuler ce rendez-vous en ligne jusqu’au {date}, {time}.',
                        texts.deadline(until)
                      )
                  : t(
                      'Le report en ligne n’est plus possible : il reste moins de 2 heures ouvrées avant le rendez-vous.'
                    )}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </article>
  );
}
