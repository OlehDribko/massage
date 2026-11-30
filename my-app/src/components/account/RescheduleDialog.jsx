'use client';

import { useEffect, useRef, useState } from 'react';

import AccountButton from '@/components/account/AccountButton';
import AccountDialog from '@/components/account/AccountDialog';
import { Icon, useBookingTexts } from '@/components/account/AppointmentCard';
import StatusMessage from '@/components/ui/StatusMessage';
import { useFormat, useT } from '@/i18n/client';
import { fetchAvailability } from '@/lib/api/public';
import { bookingErrorMessage } from '@/lib/booking/labels';
import { rescheduleUntil } from '@/lib/booking/myBookings';

const STRIP = 7;

const label12 =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase';

/** Figma « Picker / Arrow button » (964:4021). */
function Arrow({ direction, onClick, disabled, label, small = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`border-secondary-200 focus-visible:outline-third-200 flex shrink-0 items-center justify-center rounded-full border bg-white focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-35 ${small ? 'size-9' : 'size-11'}`}
    >
      <Icon name={direction === 'prev' ? 'arrow-prev' : 'arrow-next'} />
    </button>
  );
}

/** `days` of the API → the next local month "YYYY-MM-01" helpers. */
const monthOf = (date) => date.slice(0, 7);
const shiftMonth = (month, delta) => {
  const [year, m] = month.split('-').map(Number);
  const next = new Date(Date.UTC(year, m - 1 + delta, 1));
  return next.toISOString().slice(0, 7);
};
const daysInMonth = (month) => {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
};
// Monday = 0 … Sunday = 6.
const mondayIndex = (date) =>
  (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;

/**
 * « Перенести запис » (Figma 965:3967 / 965:4226): the current time, until
 * when moving is possible, the new day (a 7-day strip, or the month with
 * « Відкрити календар »), the free times of that day, « Зберегти » once a
 * new time is chosen. Free times come from the public availability API
 * (the whole booking horizon in one request); the current start is hidden.
 */
export default function RescheduleDialog({ booking, onClose, onSave }) {
  const t = useT();
  const texts = useBookingTexts();
  const {
    formatLocalDate,
    formatMonthShort,
    formatTime,
    formatWeekday,
    intlLocale,
  } = useFormat();
  // « Листопад 2026 »: the month on its own (nominative), without « р. ».
  const monthTitle = (month) => {
    const text = new Intl.DateTimeFormat(intlLocale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
      .format(new Date(`${month}-15T12:00:00Z`))
      .replace(/\s?(р\.|г\.)$/, '');
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const [result, setResult] = useState({ status: 'loading' });
  const [reload, setReload] = useState(0);
  const [day, setDay] = useState(null);
  const [slot, setSlot] = useState(null);
  const [stripStart, setStripStart] = useState(0);
  const [calendar, setCalendar] = useState(false);
  const [month, setMonth] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    fetchAvailability(booking.service.id, {}, { signal: abort.signal })
      .then((data) => setResult({ status: 'ready', data }))
      .catch((caught) => {
        if (caught?.name !== 'AbortError') {
          setResult({ status: 'error', error: caught });
        }
      });
    return () => abort.abort();
  }, [booking.service.id, reload]);

  const days =
    result.status === 'ready'
      ? result.data.days.map((entry) => ({
          ...entry,
          slots: entry.slots.filter((s) => s.startsAt !== booking.startsAt),
        }))
      : [];
  const byDate = new Map(days.map((entry) => [entry.date, entry]));
  const firstOpen = days.find((entry) => entry.slots.length)?.date ?? null;
  const activeDay = day ?? firstOpen;
  const activeSlots = activeDay ? (byDate.get(activeDay)?.slots ?? []) : [];
  const activeMonth = month ?? (activeDay ? monthOf(activeDay) : null);
  const strip = days.slice(stripStart, stripStart + STRIP);
  const until = rescheduleUntil(booking);
  const deadline = until ? texts.deadline(until) : null;

  const pickDay = (date) => {
    setDay(date);
    setSlot(null);
    setError(null);
    const index = days.findIndex((entry) => entry.date === date);
    if (index >= 0 && (index < stripStart || index >= stripStart + STRIP)) {
      setStripStart(Math.max(0, Math.min(index, days.length - STRIP)));
    }
  };

  const save = async () => {
    if (!slot || busyRef.current) return;
    busyRef.current = true;
    setPending(true);
    setError(null);
    try {
      await onSave(slot);
    } catch (caught) {
      setError(caught);
      if (caught?.code === 'SLOT_UNAVAILABLE') {
        setSlot(null);
        setReload((value) => value + 1);
      }
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  const chip = (selected) =>
    `flex flex-col items-center justify-center border font-montserrat transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-third-200 disabled:cursor-not-allowed disabled:opacity-40 ${
      selected
        ? 'border-secondary-900 bg-secondary-900 text-white'
        : 'border-secondary-200 bg-white text-gray-900 hover:border-third-200'
    }`;

  const monthCells = () => {
    if (!activeMonth) return [];
    const first = `${activeMonth}-01`;
    const blanks = Array.from({ length: mondayIndex(first) }, () => null);
    const dates = Array.from(
      { length: daysInMonth(activeMonth) },
      (_, i) => `${activeMonth}-${String(i + 1).padStart(2, '0')}`
    );
    return [...blanks, ...dates];
  };
  const firstMonth = days.length ? monthOf(days[0].date) : null;
  const lastMonth = days.length ? monthOf(days[days.length - 1].date) : null;

  return (
    <AccountDialog
      open
      wide
      title={t('Déplacer le rendez-vous')}
      closeLabel={t('Fermer')}
      busy={pending}
      onClose={onClose}
      actions={
        <div className="flex flex-col gap-3">
          {error ? (
            <div role="alert">
              <StatusMessage type="error">
                {bookingErrorMessage(error, t)}
              </StatusMessage>
            </div>
          ) : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <AccountButton
              variant="outline"
              wide={false}
              className="h-[54px] w-full sm:w-auto"
              onClick={onClose}
              disabled={pending}
            >
              {t('Fermer')}
            </AccountButton>
            <AccountButton
              wide={false}
              className="h-[54px] w-full px-10 sm:w-auto"
              onClick={save}
              disabled={!slot || pending}
              busy={pending}
            >
              {t('Enregistrer')}
            </AccountButton>
          </div>
        </div>
      }
    >
      <p className="text-body-sm tracking-[0.01em]">
        {t('Actuellement : {when} – {end}', {
          when: texts.when(booking.startsAt),
          end: formatTime(booking.endsAt),
        })}
      </p>
      {deadline ? (
        <div className="bg-secondary-100 mt-4 flex items-start gap-2 rounded-xl px-3.5 py-3">
          <Icon name="info" />
          <p className="text-body-sm tracking-[0.01em]">
            {deadline.today
              ? t(
                  'Report en ligne possible jusqu’à aujourd’hui, {time}, soit 2 heures ouvrées avant le début de la séance.',
                  deadline
                )
              : t(
                  'Report en ligne possible jusqu’au {date}, {time}, soit 2 heures ouvrées avant le début de la séance.',
                  deadline
                )}
          </p>
        </div>
      ) : null}

      <div className="flex items-center justify-between pt-6 pb-2">
        <p className={label12}>{t('Nouvelle date')}</p>
        <button
          type="button"
          onClick={() => setCalendar((value) => !value)}
          aria-expanded={calendar}
          className="focus-visible:outline-third-200 flex h-11 items-center gap-1.5 px-1 text-xs leading-normal font-semibold tracking-[0.01em] text-gray-900 underline underline-offset-2 focus-visible:outline-2"
        >
          <Icon name="calendar-link" />
          {calendar ? t('Masquer le calendrier') : t('Ouvrir le calendrier')}
        </button>
      </div>

      {result.status === 'loading' ? (
        <p role="status" className="text-body-sm py-6 text-gray-800">
          {t('Recherche des horaires disponibles…')}
        </p>
      ) : null}
      {result.status === 'error' ? (
        <div className="flex flex-col items-start gap-3 py-2">
          <StatusMessage type="error">
            {bookingErrorMessage(result.error, t)}
          </StatusMessage>
          <AccountButton
            variant="outline"
            wide={false}
            onClick={() => {
              setResult({ status: 'loading' });
              setReload((value) => value + 1);
            }}
          >
            {t('Réessayer')}
          </AccountButton>
        </div>
      ) : null}

      {result.status === 'ready' && !calendar ? (
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Arrow
            direction="prev"
            label={t('Jours précédents')}
            disabled={stripStart === 0}
            onClick={() => setStripStart((v) => Math.max(0, v - STRIP))}
          />
          <div className="grid min-w-0 flex-1 grid-cols-7 gap-1 sm:gap-1.5">
            {strip.map((entry) => (
              <button
                key={entry.date}
                type="button"
                disabled={!entry.slots.length}
                aria-pressed={entry.date === activeDay}
                onClick={() => pickDay(entry.date)}
                className={`${chip(entry.date === activeDay)} h-[68px] gap-0.5 rounded-[14px] sm:h-[88px] sm:gap-[3px] sm:rounded-2xl`}
              >
                <span className="text-[0.625rem] font-semibold tracking-[0.06em] uppercase sm:text-[0.6875rem]">
                  {formatWeekday(entry.date, 'short').replace('.', '')}
                </span>
                <span className="font-faustina text-xl leading-none sm:text-[1.625rem]">
                  {Number(entry.date.slice(8))}
                </span>
                <span className="text-[0.625rem] sm:text-[0.6875rem]">
                  {formatMonthShort(entry.date)}
                </span>
                <span className="sr-only">
                  {formatLocalDate(entry.date)}
                  {entry.slots.length ? '' : ` — ${t('complet')}`}
                </span>
              </button>
            ))}
          </div>
          <Arrow
            direction="next"
            label={t('Jours suivants')}
            disabled={stripStart + STRIP >= days.length}
            onClick={() =>
              setStripStart((v) =>
                Math.min(v + STRIP, Math.max(0, days.length - STRIP))
              )
            }
          />
        </div>
      ) : null}

      {result.status === 'ready' && calendar && activeMonth ? (
        <div className="border-secondary-200 flex flex-col gap-0.5 rounded-2xl border bg-white px-3.5 py-2.5">
          <div className="flex items-center justify-between pb-2">
            <Arrow
              small
              direction="prev"
              label={t('Mois précédent')}
              disabled={activeMonth <= firstMonth}
              onClick={() => setMonth(shiftMonth(activeMonth, -1))}
            />
            <p className="font-faustina text-secondary-900 text-[1.1875rem]">
              {monthTitle(activeMonth)}
            </p>
            <Arrow
              small
              direction="next"
              label={t('Mois suivant')}
              disabled={activeMonth >= lastMonth}
              onClick={() => setMonth(shiftMonth(activeMonth, 1))}
            />
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center text-[0.6875rem] font-semibold tracking-[0.06em] text-gray-800 uppercase">
            {/* A known Monday-to-Sunday week, for the weekday names. */}
            {[
              '2026-11-30',
              '2026-12-01',
              '2026-12-02',
              '2026-12-03',
              '2026-12-04',
              '2026-12-05',
              '2026-12-06',
            ].map((date) => (
              <span key={date} aria-hidden>
                {formatWeekday(date, 'short').replace('.', '')}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {monthCells().map((date, index) =>
              date ? (
                <button
                  key={date}
                  type="button"
                  disabled={!byDate.get(date)?.slots.length}
                  aria-pressed={date === activeDay}
                  aria-label={formatLocalDate(date)}
                  onClick={() => pickDay(date)}
                  className={`text-body-sm focus-visible:outline-third-200 h-8 rounded-full tracking-[0.01em] focus-visible:outline-2 disabled:cursor-not-allowed disabled:text-gray-100 ${
                    date === activeDay
                      ? 'bg-secondary-900 text-white'
                      : 'text-secondary-900 hover:bg-secondary-100'
                  }`}
                >
                  {Number(date.slice(8))}
                </button>
              ) : (
                <span key={`blank-${index}`} />
              )
            )}
          </div>
        </div>
      ) : null}

      {result.status === 'ready' ? (
        <>
          <p className={`${label12} pt-6 pb-2`}>{t('Nouvel horaire')}</p>
          {activeSlots.length ? (
            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {activeSlots.map((entry) => (
                <button
                  key={entry.startsAt}
                  type="button"
                  aria-pressed={slot?.startsAt === entry.startsAt}
                  onClick={() => {
                    setSlot(entry);
                    setError(null);
                  }}
                  className={`${chip(slot?.startsAt === entry.startsAt)} h-12 rounded-[14px] text-base font-medium sm:h-14 sm:w-[104px] sm:text-[1.0625rem]`}
                >
                  {formatTime(entry.startsAt, result.data.timeZone)}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-body-sm text-gray-800">
              {t('Aucun horaire disponible pour le moment.')}
            </p>
          )}
        </>
      ) : null}
    </AccountDialog>
  );
}
