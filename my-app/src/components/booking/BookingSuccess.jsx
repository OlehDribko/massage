'use client';

import { useEffect } from 'react';

import AccountButton from '@/components/account/AccountButton';
import {
  Icon,
  STUDIO_ADDRESS,
  useBookingTexts,
  useMapsUrl,
} from '@/components/account/AppointmentCard';
import Tag from '@/components/account/Tag';
import AccountShell from '@/components/auth/AccountShell';
import { useAccountData } from '@/components/auth/useAccountData';
import SuccessCheck from '@/components/booking/SuccessCheck';
import Notice from '@/components/ui/Notice';
import { BUSINESS, SITE } from '@/config/site';
import { useFormat, useRouter, useServiceName, useT } from '@/i18n/client';
import { msg } from '@/i18n/translate';
import { currentProfile } from '@/lib/auth/session';
import { googleCalendarUrl } from '@/lib/booking/calendar';
import {
  bookingErrorMessage,
  clientNotificationText,
} from '@/lib/booking/labels';
import { rescheduleUntil } from '@/lib/booking/myBookings';

const STUDIO = { name: SITE.name, address: BUSINESS.address };

const STEPS = [
  msg('Soin'),
  msg('Horaire'),
  msg('Coordonnées'),
  msg('Confirmation'),
];

// « До зустрічі в середу » / « до вівторка, 24 листопада » by weekday
// (0 = Sunday): one key per day so each language can decline it.
const SEE_YOU = [
  msg('À dimanche'),
  msg('À lundi'),
  msg('À mardi'),
  msg('À mercredi'),
  msg('À jeudi'),
  msg('À vendredi'),
  msg('À samedi'),
];
const UNTIL_DAY = [
  msg('jusqu’au dimanche {date}, {time}'),
  msg('jusqu’au lundi {date}, {time}'),
  msg('jusqu’au mardi {date}, {time}'),
  msg('jusqu’au mercredi {date}, {time}'),
  msg('jusqu’au jeudi {date}, {time}'),
  msg('jusqu’au vendredi {date}, {time}'),
  msg('jusqu’au samedi {date}, {time}'),
];

const weekdayOf = (localDate) => new Date(`${localDate}T12:00:00Z`).getUTCDay();

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Figma « Booking / Step » (976:4733): a finished booking step. */
function Steps() {
  const t = useT();
  return (
    <ol
      aria-label={t('Étapes de la réservation')}
      className="font-montserrat flex flex-wrap gap-x-[18px] gap-y-2.5 pt-6 sm:gap-x-8 sm:gap-y-3 sm:pt-10"
    >
      {STEPS.map((label) => (
        <li
          key={label}
          className="flex items-center gap-2 text-xs leading-normal tracking-[0.02em] whitespace-nowrap text-gray-900 sm:gap-3 sm:text-base sm:leading-[1.55]"
        >
          <span className="bg-secondary-100 flex size-[22px] shrink-0 items-center justify-center rounded-full sm:size-[26px]">
            <Icon name="check" size={16} className="size-3.5! sm:size-4!" />
          </span>
          {t(label)}
          <span className="sr-only"> {t(' (terminé)')}</span>
        </li>
      ))}
    </ol>
  );
}

/** One line of « Rules »: bold label, then « — » and its limit. */
function Rule({ icon, label, children }) {
  return (
    <p className="flex items-center gap-2 text-xs leading-[1.45] tracking-[0.01em] text-gray-800 sm:text-[0.875rem]">
      <Icon name={icon} size={16} />
      <span className="min-w-0 flex-1">
        <span className="font-semibold text-gray-900">{label}</span> —{' '}
        {children}
      </span>
    </p>
  );
}

/**
 * Figma « Booking / Confirmation card » (976:4824): date and service on
 * secondary-100 with the « Заплановано » tag, then the address with the
 * directions link, duration and price, and the online move and cancel
 * limits.
 */
function ConfirmationCard({ booking }) {
  const t = useT();
  const texts = useBookingTexts();
  const serviceName = useServiceName();
  const { formatLocalDate, formatTime, formatWeekday, localDateOf } =
    useFormat();
  const directions = useMapsUrl();
  const day = localDateOf(booking.startsAt);
  const until = booking.allowedActions?.reschedule
    ? rescheduleUntil(booking)
    : null;
  const untilDay = until ? localDateOf(until) : null;
  const limit = until
    ? t(UNTIL_DAY[weekdayOf(untilDay)], {
        date: formatLocalDate(untilDay, { weekday: undefined }),
        time: formatTime(until),
      })
    : t('n’est plus possible (moins de 2 heures ouvrées)');

  return (
    <article className="border-secondary-200 font-montserrat w-full overflow-hidden rounded-[18px] border bg-white sm:max-w-[780px] sm:rounded-[20px]">
      <div className="border-secondary-200 bg-secondary-100 text-secondary-900 flex flex-col-reverse items-start gap-2.5 border-b px-4 pt-[18px] pb-4 sm:flex-row sm:gap-6 sm:px-7 sm:pt-6 sm:pb-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="font-faustina text-2xl leading-[1.3] font-normal sm:text-[2.125rem] sm:leading-[1.15]">
            {capitalize(formatWeekday(day))},{' '}
            {formatLocalDate(day, { weekday: undefined })}
            {/* The phone frame (977:4957) leaves the year out. */}
            <span className="hidden sm:inline"> {day.slice(0, 4)}</span> ·{' '}
            {formatTime(booking.startsAt)}
          </h2>
          <p className="text-base leading-normal font-semibold tracking-[0.01em]">
            {serviceName(booking.service)}
          </p>
        </div>
        <Tag dot>{t('À venir')}</Tag>
      </div>

      <div className="flex flex-col gap-3 p-4 text-[0.875rem] leading-normal tracking-[0.01em] text-gray-900 sm:px-7 sm:pt-[18px] sm:pb-[22px] sm:text-base">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Icon name="location" size={16} />
          <span>{STUDIO_ADDRESS}</span>
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-300 hover:text-third-200 text-[0.875rem] font-semibold underline sm:text-xs"
          >
            {t('Itinéraire')}
            <span className="sr-only"> {t(' (nouvelle fenêtre)')}</span>
          </a>
        </p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <p className="flex items-center gap-2.5">
            <Icon name="timer" size={16} />
            {texts.duration(booking)}
          </p>
          <Icon name="dot" size={4} />
          <p className="flex items-center gap-2.5">
            <Icon name="money" size={16} />
            {t('{price} · règlement au cabinet', {
              price: texts.price(booking),
            })}
          </p>
        </div>
        <div className="pt-1.5 pb-0.5">
          <div className="h-px bg-black/10" />
        </div>
        <div className="flex flex-col gap-1.5">
          {/* One limit for both (2 working hours before, from the API). */}
          <Rule icon="schedule" label={t('Report en ligne')}>
            {limit}
          </Rule>
          <Rule icon="close-small" label={t('Annulation en ligne')}>
            {limit}
          </Rule>
        </div>
      </div>
    </article>
  );
}

function Success({ bookingId, enabled, firstName }) {
  const t = useT();
  const router = useRouter();
  const serviceName = useServiceName();
  const { localDateOf } = useFormat();
  const { status, data, error, reload } = useAccountData(
    `/api/bookings/${encodeURIComponent(bookingId)}`,
    { enabled }
  );
  const booking = data?.booking;
  const listHref = `/compte/reservations?rdv=${encodeURIComponent(bookingId)}`;
  // Only a booking just made (not yet moved or cancelled) gets this page;
  // any other one opens in « Мої записи ».
  const fresh =
    booking &&
    booking.status === 'confirmed' &&
    booking.phase === 'upcoming' &&
    (booking.history?.length ?? 1) <= 1;

  useEffect(() => {
    if (booking && !fresh) router.replace(listHref);
  }, [booking, fresh, listHref, router]);

  if (status === 'loading' || status === 'idle' || (booking && !fresh)) {
    return (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement du rendez-vous…')}
      </p>
    );
  }
  if (status === 'error') {
    const missing =
      error?.code === 'BOOKING_NOT_FOUND' || error?.status === 404;
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice tone="error">
          {missing
            ? t('Rendez-vous introuvable.')
            : bookingErrorMessage(error, t)}
        </Notice>
        {missing ? (
          <AccountButton href="/compte/reservations" variant="outline">
            {t('Mes réservations')}
          </AccountButton>
        ) : (
          <AccountButton variant="outline" onClick={reload}>
            {t('Réessayer')}
          </AccountButton>
        )}
      </div>
    );
  }

  const notification = clientNotificationText(booking.notification, t);
  const weekday = weekdayOf(localDateOf(booking.startsAt));

  return (
    <div className="flex flex-col">
      <Steps />
      <div className="flex flex-col items-center pt-6 text-center sm:pt-9">
        <SuccessCheck />
        <h1 className="font-faustina text-secondary-900 pt-3.5 text-[2.25rem] leading-[1.15] font-normal sm:text-[4rem] sm:leading-[1.08] sm:tracking-[-0.01em]">
          {t(SEE_YOU[weekday])}
          {firstName ? (
            <>
              , <span className="heading-accent">{firstName}</span>
            </>
          ) : null}
        </h1>
        <p className="font-montserrat pt-4 text-base leading-normal tracking-[0.01em] text-gray-800 sm:text-lg sm:leading-[1.4]">
          {t('Votre rendez-vous est confirmé.')}{' '}
          {notification ?? t('Le règlement se fait sur place.')}
        </p>
        <div className="flex w-full justify-center pt-7 text-left sm:pt-10">
          <ConfirmationCard booking={booking} />
        </div>
        <div className="flex w-full flex-col gap-3 pt-6 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4 sm:pt-8">
          <AccountButton
            href={listHref}
            className="h-[54px] px-3 sm:min-w-[260px] sm:px-10"
          >
            {t('Voir mes réservations')}
          </AccountButton>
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
            className="rounded-pill font-montserrat hover:border-third-200 hover:text-third-200 inline-flex h-[54px] w-full items-center justify-center border-[0.5px] border-gray-900 px-3 text-[0.875rem] leading-normal font-medium tracking-[0.05em] whitespace-nowrap text-gray-900 uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 motion-reduce:transition-none sm:w-auto sm:min-w-[260px] sm:px-8"
          >
            {t('Ajouter à Google Agenda')}
            <span className="sr-only"> {t(' (nouvelle fenêtre)')}</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Figma « Бронювання — успіх » (977:4737 / 977:4872): the page right after
 * booking (/compte/reservations/[id]?confirmee=1).
 */
export default function BookingSuccess({ bookingId }) {
  return (
    <AccountShell
      title={null}
      current={null}
      returnTo={`/compte/reservations/${bookingId}?confirmee=1`}
    >
      {({ state, status }) => (
        <Success
          bookingId={bookingId}
          enabled={status === 'member' || status === 'admin'}
          firstName={
            currentProfile(state)?.profile?.name?.trim().split(/\s+/)[0] ?? null
          }
        />
      )}
    </AccountShell>
  );
}
