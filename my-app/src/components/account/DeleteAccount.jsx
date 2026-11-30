'use client';

import { useRef, useState } from 'react';

import AccountButton, { DIALOG_PAIR } from '@/components/account/AccountButton';
import AccountDialog from '@/components/account/AccountDialog';
import StatusMessage from '@/components/ui/StatusMessage';
import { useFormat, useRouter, useT } from '@/i18n/client';
import { ApiError } from '@/lib/auth/session';

const STUDIO_TIME_ZONE = 'Europe/Paris';

/** Bookings that keep the account (confirmed, not ended). */
const activeBookings = (bookings = []) =>
  bookings
    .filter(
      (booking) =>
        booking.status === 'confirmed' &&
        ['upcoming', 'in_progress'].includes(booking.phase)
    )
    .map((booking) => ({
      id: booking.id,
      startsAt: booking.startsAt,
      serviceName: booking.service?.name ?? '',
      phase: booking.phase,
    }));

/**
 * « Видалити мій обліковий запис » (Figma 933:3117–3154, decisions of
 * 2026-11-30): DELETE /api/me. Nothing is cancelled for the client: while
 * a booking has not ended or a gift card request is being handled, the
 * deletion is refused (409 ACCOUNT_DELETION_BLOCKED) and a dialog says
 * what to do. Upcoming bookings are checked before the confirmation;
 * gift card requests (no client list in the API) and a booking made
 * meanwhile come with the 409. Not shown to the administrator.
 */
export default function DeleteAccount({ controller }) {
  const t = useT();
  const router = useRouter();
  const { formatDateTime } = useFormat();
  const [dialog, setDialog] = useState(null); // 'confirm' | 'blocked'
  const [blockers, setBlockers] = useState(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busyRef = useRef(false);

  const open = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setChecking(true);
    setFailed(false);
    try {
      const { bookings } = await controller.api('/api/bookings');
      const active = activeBookings(bookings);
      if (active.length) {
        setBlockers({ activeBookings: active, openGiftCardRequests: [] });
        setDialog('blocked');
        return;
      }
    } catch {
      // The server checks again on delete: the confirmation can be shown.
    } finally {
      busyRef.current = false;
      setChecking(false);
    }
    setDialog('confirm');
  };

  const remove = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPending(true);
    setFailed(false);
    try {
      await controller.deleteAccount();
      setDialog(null);
      router.replace('/');
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'ACCOUNT_DELETION_BLOCKED'
      ) {
        setBlockers({
          activeBookings: error.details?.activeBookings ?? [],
          openGiftCardRequests: error.details?.openGiftCardRequests ?? [],
        });
        setDialog('blocked');
      } else {
        setFailed(true);
      }
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  const close = () => {
    setDialog(null);
    setFailed(false);
  };

  const upcoming =
    blockers?.activeBookings.filter((b) => b.phase !== 'in_progress') ?? [];
  const inProgress = blockers?.activeBookings.some(
    (b) => b.phase === 'in_progress'
  );
  const giftCards = (blockers?.openGiftCardRequests.length ?? 0) > 0;

  return (
    <>
      <AccountButton
        variant="danger"
        onClick={open}
        disabled={checking}
        aria-haspopup="dialog"
      >
        {t('Supprimer mon compte')}
      </AccountButton>

      <AccountDialog
        open={dialog === 'confirm'}
        title={t('Supprimer votre compte ?')}
        busy={pending}
        onClose={close}
        actions={
          <div className="flex flex-col gap-3">
            {failed ? (
              <div role="alert">
                <StatusMessage type="error">
                  {t('Impossible de supprimer le compte. Réessayez.')}
                </StatusMessage>
              </div>
            ) : null}
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <AccountButton
                variant="outline"
                wide={false}
                className="w-full sm:w-auto sm:flex-1"
                onClick={remove}
                disabled={pending}
                busy={pending}
              >
                {t('Supprimer')}
              </AccountButton>
              <AccountButton
                variant="dark"
                wide={false}
                className="w-full sm:w-auto sm:flex-1"
                onClick={close}
                disabled={pending}
                autoFocus
              >
                {t('Conserver')}
              </AccountButton>
            </div>
          </div>
        }
      >
        <p>{t('Cette action est irréversible. Après la suppression :')}</p>
        <ul className="text-body-sm list-disc pt-3 pl-[21px] tracking-[0.01em]">
          <li>
            {t(
              'nous effaçons votre profil : nom, adresse e-mail et numéro de téléphone ;'
            )}
          </li>
          <li>
            {t(
              'vous ne pourrez plus vous connecter avec Google ni avec un mot de passe à cette adresse ;'
            )}
          </li>
          <li>
            {t(
              'l’historique de vos visites reste au cabinet pendant 2 ans, puis il est anonymisé ;'
            )}
          </li>
          <li>
            {t(
              'votre inscription à la newsletter ne change pas : désinscription possible avec le lien de chaque e-mail.'
            )}
          </li>
        </ul>
      </AccountDialog>

      <AccountDialog
        open={dialog === 'blocked'}
        title={t('Impossible de supprimer votre compte pour l’instant')}
        onClose={close}
        actions={
          <div
            className={`grid grid-cols-1 gap-3 ${upcoming.length ? 'sm:grid-cols-2' : ''}`}
          >
            <AccountButton
              variant="outline"
              wide={false}
              className={`${DIALOG_PAIR} order-2 sm:order-1`}
              onClick={close}
              autoFocus={!upcoming.length}
            >
              {t('Fermer')}
            </AccountButton>
            {upcoming.length ? (
              <AccountButton
                wide={false}
                className={`${DIALOG_PAIR} order-1 sm:order-2`}
                href="/compte/reservations"
                onClick={close}
              >
                {t('Mes réservations')}
              </AccountButton>
            ) : null}
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {upcoming.length ? (
            <>
              <p>
                {t(
                  'Vous avez des rendez-vous à venir. Annulez-les pour pouvoir supprimer votre compte :'
                )}
              </p>
              <ul className="text-body-sm list-disc pl-[21px] tracking-[0.01em]">
                {upcoming.map((booking) => (
                  <li key={booking.id}>
                    {formatDateTime(booking.startsAt, STUDIO_TIME_ZONE)} ·{' '}
                    {booking.serviceName}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {inProgress ? (
            <p>
              {t(
                'Votre séance est en cours. Vous pourrez supprimer votre compte une fois qu’elle sera terminée.'
              )}
            </p>
          ) : null}
          {giftCards ? (
            <p>
              {t(
                'Votre demande de carte cadeau est en cours de traitement. Attendez qu’elle soit traitée ou contactez le cabinet.'
              )}
            </p>
          ) : null}
        </div>
      </AccountDialog>
    </>
  );
}
