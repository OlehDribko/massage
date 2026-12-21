'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import AccountButton, { DIALOG_PAIR } from '@/components/account/AccountButton';
import AccountDialog from '@/components/account/AccountDialog';
import AppointmentCard, {
  Icon,
  MetaEvent,
  useBookingTexts,
} from '@/components/account/AppointmentCard';
import RescheduleDialog from '@/components/account/RescheduleDialog';
import AccountShell from '@/components/auth/AccountShell';
import { useAccountData } from '@/components/auth/useAccountData';
import StatusMessage from '@/components/ui/StatusMessage';
import { useT } from '@/i18n/client';
import { msg } from '@/i18n/translate';
import { rich } from '@/i18n/rich';
import {
  bookingErrorMessage,
  clientChangeErrorMessage,
} from '@/lib/booking/labels';
import {
  HISTORY_FILTERS,
  HISTORY_PAGE,
  filterHistory,
  splitBookings,
} from '@/lib/booking/myBookings';

const FILTER_LABELS = {
  all: msg('Tous'),
  past: msg('Passés'),
  cancelled: msg('Annulés'),
};

const sectionLabel =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase';
const listBox =
  'flex w-full flex-col divide-y divide-black/7 overflow-hidden rounded-[20px] border border-black/7 bg-white sm:rounded-3xl';

/** Figma « Empty state / Records » (947:2933). */
function EmptyState({ title, text }) {
  return (
    <div className="border-secondary-200 bg-secondary-100 flex flex-col items-center gap-3 rounded-[20px] border border-dashed px-4 py-8 text-center sm:rounded-3xl sm:px-8 sm:py-11">
      <span className="flex size-14 items-center justify-center rounded-full bg-white">
        <Icon name="calendar-empty" size={28} />
      </span>
      <p className="font-faustina text-secondary-900 text-2xl leading-[1.2] sm:text-[1.875rem] sm:leading-[1.15]">
        {title}
      </p>
      <p className="font-montserrat text-body-sm max-w-[460px] leading-[1.55] tracking-[0.01em] text-gray-800 sm:text-base">
        {text}
      </p>
    </div>
  );
}

/** Figma « Appointment row » (948:3000): date + summary, then an action. */
function Row({ booking, children }) {
  const texts = useBookingTexts();
  return (
    <div className="font-montserrat flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6 sm:py-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-base leading-normal font-semibold text-gray-900 sm:text-[1.0625rem]">
          {texts.when(booking.startsAt)}
        </p>
        <p className="text-body-sm tracking-[0.01em] text-gray-800">
          {texts.summary(booking)}
        </p>
      </div>
      {children}
    </div>
  );
}

/** Figma « Segmented / History filter » (947:2910). */
function HistoryFilter({ value, onChange }) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t('Filtrer l’historique')}
      className="font-montserrat flex gap-1 self-start rounded-full border border-black/7 bg-white p-1"
    >
      {HISTORY_FILTERS.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`text-body-sm focus-visible:outline-third-200 h-9 rounded-full px-4 tracking-[0.01em] focus-visible:outline-2 ${
            value === key
              ? 'bg-secondary-900 text-white'
              : 'hover:text-third-200 text-gray-900'
          }`}
        >
          {t(FILTER_LABELS[key])}
        </button>
      ))}
    </div>
  );
}

/** « Записатися знову »: the same massage (its times) or another one. */
function RebookDialog({ booking, onClose }) {
  const t = useT();
  const texts = useBookingTexts();
  return (
    <AccountDialog
      open
      title={t('Réserver à nouveau')}
      onClose={onClose}
      closeLabel={t('Fermer')}
      actions={
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AccountButton
            variant="outline"
            wide={false}
            href="/reserver"
            className={`${DIALOG_PAIR} order-2 sm:order-1`}
          >
            {t('Un autre massage')}
          </AccountButton>
          <AccountButton
            wide={false}
            href={`/reserver/${booking.service.id}`}
            className={`${DIALOG_PAIR} order-1 sm:order-2`}
          >
            {t('Le même massage')}
          </AccountButton>
        </div>
      }
    >
      <p>
        {t(
          'Souhaitez-vous réserver à nouveau « {service} » ou choisir un autre massage ?',
          {
            service: texts.service(booking),
          }
        )}
      </p>
    </AccountDialog>
  );
}

function BookingsContent({ enabled, controller }) {
  const t = useT();
  const texts = useBookingTexts();
  const searchParams = useSearchParams();
  const focusId = searchParams.get('rdv');
  const { status, data, error, reload, replace } = useAccountData(
    '/api/bookings',
    { enabled }
  );
  const [filter, setFilter] = useState('all');
  const [shown, setShown] = useState(HISTORY_PAGE);
  const [open, setOpen] = useState(() => new Set(focusId ? [focusId] : []));
  const [moving, setMoving] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [rebooking, setRebooking] = useState(null);
  const [pending, setPending] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [notice, setNotice] = useState(null);
  const busyRef = useRef(false);

  // An old link to a booking (/compte/reservations/[id]) opens it here.
  useEffect(() => {
    if (status !== 'ready' || !focusId) return;
    document
      .getElementById(`rdv-${focusId}`)
      ?.scrollIntoView({ block: 'center' });
  }, [status, focusId]);

  if (status === 'loading' || status === 'idle') {
    return (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement de vos réservations…')}
      </p>
    );
  }
  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-4">
        <StatusMessage type="error">
          {bookingErrorMessage(error, t)}
        </StatusMessage>
        <AccountButton variant="outline" onClick={reload}>
          {t('Réessayer')}
        </AccountButton>
      </div>
    );
  }

  const bookings = data.bookings;
  const { upcoming, history } = splitBookings(bookings);
  const [nearest, ...next] = upcoming;
  const filtered = filterHistory(history, filter);
  const visible = filtered.slice(0, shown);

  // One booking replaced by the server's fresh copy.
  const update = (booking) =>
    replace({
      ...data,
      bookings: bookings.map((b) => (b.id === booking.id ? booking : b)),
    });

  const toggle = (id) =>
    setOpen((ids) => {
      const nextIds = new Set(ids);
      if (nextIds.has(id)) nextIds.delete(id);
      else nextIds.add(id);
      return nextIds;
    });

  const move = async (booking, slot) => {
    const result = await controller.api(
      `/api/bookings/${booking.id}/reschedule`,
      { method: 'POST', body: { startsAt: slot.startsAt } }
    );
    update(result.booking);
    setMoving(null);
    setNotice(
      t('Rendez-vous déplacé au {date}.', {
        date: texts.when(result.booking.startsAt),
      })
    );
  };

  const cancel = async () => {
    if (busyRef.current || !cancelling) return;
    busyRef.current = true;
    setPending(true);
    setCancelError(null);
    try {
      const result = await controller.api(
        `/api/bookings/${cancelling.id}/cancel`,
        { method: 'POST', body: {} }
      );
      update(result.booking);
      setCancelling(null);
      // Figma 954:3927: the cancelled booking is shown in « Скасовані ».
      setFilter('cancelled');
      setShown(HISTORY_PAGE);
      setNotice(t('Rendez-vous annulé.'));
    } catch (caught) {
      setCancelError(caught);
      if (
        ['CANCELLATION_WINDOW_CLOSED', 'BOOKING_NOT_ACTIVE'].includes(
          caught?.code
        )
      ) {
        reload();
      }
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  const card = (booking, { collapsible = false, headingLevel } = {}) => (
    <AppointmentCard
      booking={booking}
      headingLevel={headingLevel}
      onMove={() => {
        setNotice(null);
        setMoving(booking);
      }}
      onCancel={() => {
        setNotice(null);
        setCancelError(null);
        setCancelling(booking);
      }}
      onCollapse={collapsible ? () => toggle(booking.id) : undefined}
    />
  );

  if (!bookings.length) {
    return (
      <EmptyState
        title={t('Vous n’avez pas encore de rendez-vous')}
        text={t(
          'Lorsque vous réserverez un massage, vos prochains rendez-vous et l’historique de vos visites apparaîtront ici.'
        )}
      />
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <div role="status" className="empty:hidden">
        {notice ? <StatusMessage type="success">{notice}</StatusMessage> : null}
      </div>

      <section aria-labelledby="rdv-prochain" className="flex flex-col gap-4">
        <h2 id="rdv-prochain" className={sectionLabel}>
          {t('Prochain rendez-vous')}
        </h2>
        {nearest ? (
          <div id={`rdv-${nearest.id}`} className="flex flex-col gap-3">
            {card(nearest)}
            <MetaEvent booking={nearest} className="pl-1" />
          </div>
        ) : (
          <EmptyState
            title={t('Aucun rendez-vous à venir pour le moment')}
            text={t(
              'Choisissez un massage et un horaire : votre nouveau rendez-vous apparaîtra ici.'
            )}
          />
        )}
      </section>

      {next.length ? (
        <section aria-labelledby="rdv-suivants" className="flex flex-col gap-4">
          <h2 id="rdv-suivants" className={sectionLabel}>
            {t('Rendez-vous suivants')}
          </h2>
          <ul className={listBox}>
            {next.map((booking) => (
              <li key={booking.id} id={`rdv-${booking.id}`}>
                {open.has(booking.id) ? (
                  <div className="flex flex-col gap-2.5 p-2 sm:p-3">
                    {card(booking, { collapsible: true })}
                    <MetaEvent booking={booking} className="pb-1 pl-2" />
                  </div>
                ) : (
                  <Row booking={booking}>
                    <button
                      type="button"
                      onClick={() => toggle(booking.id)}
                      aria-expanded="false"
                      aria-label={t('Afficher le détail')}
                      className="focus-visible:outline-third-200 -m-2 flex size-11 shrink-0 items-center justify-center self-end rounded-full focus-visible:outline-2 sm:self-auto"
                    >
                      <Icon name="chevron-down" />
                    </button>
                  </Row>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {history.length ? (
        <section
          aria-labelledby="rdv-historique"
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="rdv-historique" className={sectionLabel}>
              {t('Historique')}
            </h2>
            <HistoryFilter
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setShown(HISTORY_PAGE);
              }}
            />
          </div>
          {visible.length ? (
            <ul className={listBox}>
              {visible.map((booking) => (
                <li key={booking.id} id={`rdv-${booking.id}`}>
                  <Row booking={booking}>
                    {booking.status !== 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => setRebooking(booking)}
                        className="text-body-sm text-secondary-900 hover:text-third-200 focus-visible:outline-third-200 self-end font-medium tracking-[0.01em] whitespace-nowrap underline underline-offset-2 focus-visible:outline-2 sm:self-auto"
                      >
                        {t('Réserver à nouveau')}
                      </button>
                    ) : null}
                  </Row>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-montserrat text-body-sm text-gray-800">
              {filter === 'cancelled'
                ? t('Aucun rendez-vous annulé.')
                : t('Aucun rendez-vous passé.')}
            </p>
          )}
          {filtered.length > HISTORY_PAGE ? (
            <div className="flex flex-col items-start gap-2 pl-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-montserrat text-xs tracking-[0.01em] text-gray-800">
                {t('{shown} sur {total} rendez-vous affichés.', {
                  shown: visible.length,
                  total: filtered.length,
                })}
              </p>
              {visible.length < filtered.length ? (
                <AccountButton
                  variant="outline"
                  wide={false}
                  className="h-11 px-6"
                  onClick={() => setShown((value) => value + HISTORY_PAGE)}
                >
                  {t('Afficher plus')}
                </AccountButton>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {moving ? (
        <RescheduleDialog
          booking={moving}
          onClose={() => setMoving(null)}
          onSave={(slot) => move(moving, slot)}
        />
      ) : null}

      <AccountDialog
        open={cancelling !== null}
        title={t('Annuler le rendez-vous ?')}
        busy={pending}
        onClose={() => setCancelling(null)}
        actions={
          <div className="flex flex-col gap-3">
            {cancelError ? (
              <div role="alert">
                <StatusMessage type="error">
                  {clientChangeErrorMessage(cancelError, t)}
                </StatusMessage>
              </div>
            ) : null}
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <AccountButton
                variant="outline"
                wide={false}
                className="h-[54px] w-full sm:flex-1"
                onClick={() => setCancelling(null)}
                disabled={pending}
                autoFocus
              >
                {t('Conserver')}
              </AccountButton>
              <AccountButton
                wide={false}
                className="h-[54px] w-full sm:flex-1"
                onClick={cancel}
                disabled={pending}
                busy={pending}
              >
                {t('Annuler')}
              </AccountButton>
            </div>
          </div>
        }
      >
        {cancelling ? (
          <>
            <p>
              {texts.service(cancelling)} · {texts.when(cancelling.startsAt)}.
            </p>
            <div className="pt-4">
              <StatusMessage type="note">
                {t(
                  'L’annulation en ligne est possible jusqu’à 2 heures ouvrées avant le rendez-vous.'
                )}
              </StatusMessage>
            </div>
          </>
        ) : null}
      </AccountDialog>

      {rebooking ? (
        <RebookDialog booking={rebooking} onClose={() => setRebooking(null)} />
      ) : null}
    </div>
  );
}

/**
 * /compte/reservations « Мої записи » (designer mock-up 949:2914): the
 * nearest booking as a card, the next ones as rows that open into the same
 * card, the history (all / past / cancelled, 5 at a time); moving and
 * cancelling in dialogs on this page. `?rdv=<id>` opens and shows one
 * booking (old links to /compte/reservations/<id> redirect here).
 */
export default function MyBookings() {
  const t = useT();
  return (
    <AccountShell
      title={
        <>
          {rich(t('Mes <accent>réservations</accent>'), {
            accent: (chunks) => (
              <span className="heading-accent">{chunks}</span>
            ),
          })}
        </>
      }
      action={
        <AccountButton href="/reserver" className="sm:min-w-0">
          {t('Réserver une prestation')}
        </AccountButton>
      }
      current="reservations"
      returnTo="/compte/reservations"
    >
      {({ status, controller }) => (
        <BookingsContent
          controller={controller}
          enabled={status === 'member' || status === 'admin'}
        />
      )}
    </AccountShell>
  );
}
