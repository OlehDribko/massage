'use client';

import { useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import AccountButton from '@/components/account/AccountButton';
import ContactForm from '@/components/account/ContactForm';
import DeleteAccount from '@/components/account/DeleteAccount';
import NewsletterSection from '@/components/account/NewsletterSection';
import PasswordSection from '@/components/account/PasswordSection';
import UnsavedChanges, {
  useConfirmLeave,
} from '@/components/account/UnsavedChanges';
import AccountShell from '@/components/auth/AccountShell';
import Notice from '@/components/ui/Notice';
import PillButton from '@/components/ui/PillButton';
import StatusMessage from '@/components/ui/StatusMessage';
import { AUTH_ROUTES } from '@/config/auth';
import { useRouter, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import {
  authErrorMessage,
  currentProfile,
  profileErrorMessage,
  safeReturnPath,
} from '@/lib/auth/session';
import { readinessSteps } from '@/lib/booking/labels';
import { marketingAvailability } from '@/lib/marketing';

/**
 * One block of the page (Figma « Мій профіль » 931:1630): Faustina 28
 * title, 16 px intro, then the form; 40 px above and below (phone 32),
 * a 1 px rule between blocks.
 */
function Section({ id, title, intro, children }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-6 flex-col gap-6 border-b border-black/10 py-8 first:pt-1 last:border-b-0 sm:py-10 sm:first:pt-0"
    >
      <div className="font-montserrat flex flex-col gap-2">
        <h2
          id={`${id}-title`}
          className="font-faustina text-h6 text-secondary-900 font-normal"
        >
          {title}
        </h2>
        {intro ? (
          <p className="text-body tracking-[0.01em] text-gray-800">{intro}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** « Вийти » + « Видалити мій обліковий запис » (Figma 931:1764). */
function AccountActions({ controller, isAdmin }) {
  const t = useT();
  const router = useRouter();
  const confirmLeave = useConfirmLeave();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const busyRef = useRef(false);

  const signOut = () =>
    confirmLeave(async () => {
      if (busyRef.current) return;
      busyRef.current = true;
      setPending(true);
      setError(null);
      try {
        await controller.signOut();
        router.replace('/');
      } catch (failure) {
        setError(authErrorMessage(failure, t));
      } finally {
        busyRef.current = false;
        setPending(false);
      }
    });

  return (
    <section
      aria-label={t('Compte')}
      className="flex flex-col gap-3 py-8 sm:py-10"
    >
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <AccountButton
          variant="outline"
          onClick={signOut}
          disabled={pending}
          busy={pending}
        >
          {pending ? t('Déconnexion…') : t('Se déconnecter')}
        </AccountButton>
        {isAdmin ? null : <DeleteAccount controller={controller} />}
      </div>
      <div role="status" className="empty:hidden">
        {error ? <StatusMessage type="error">{error}</StatusMessage> : null}
      </div>
    </section>
  );
}

/**
 * /compte « Мій профіль » (designer mock-up 931:1628): contact details,
 * password, newsletter, sign-out and account deletion; « Незбережені
 * зміни » guards the unsaved forms. The address itself is not edited here
 * (decision of 2026-11-30). `?retour=` (checked, same site only) brings
 * the visitor back to an unfinished booking once nothing blocks it.
 */
export default function AccountPanel() {
  const t = useT();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get('retour')
    ? safeReturnPath(searchParams.get('retour'), null)
    : null;
  const [pending, setPending] = useState(null); // 'resend' | 'refresh'
  const [message, setMessage] = useState(null); // { tone, text }
  const busyRef = useRef(false);

  const run = async (kind, task) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPending(kind);
    setMessage(null);
    try {
      await task();
    } catch (error) {
      setMessage({ tone: 'error', text: authErrorMessage(error, t) });
    } finally {
      busyRef.current = false;
      setPending(null);
    }
  };

  return (
    <UnsavedChanges>
      <AccountShell
        title={
          <>
            {rich(t('Mon <accent>compte</accent>'), {
              accent: (chunks) => (
                <span className="heading-accent">{chunks}</span>
              ),
            })}
          </>
        }
        current="profil"
        returnTo={returnTo ?? AUTH_ROUTES.account}
      >
        {({ controller, state, status }) => {
          const view = currentProfile(state);
          const profile = view?.profile;
          const user = state.user;
          const profileError =
            state.profile.status === 'error' ? state.profile.error : null;
          const needsVerification =
            profile &&
            !profile.emailVerified &&
            profile.signInProvider === 'password';
          const blockers = view?.bookingReadiness?.blockers ?? [];
          const remaining = readinessSteps(blockers, { t });

          return (
            <div className="flex flex-col">
              {returnTo && view ? (
                <div className="pb-8">
                  {remaining.length ? (
                    <Notice>
                      {t('Pour terminer votre réservation :')}{' '}
                      {remaining.map((step) => step.text).join(' ')}
                    </Notice>
                  ) : (
                    <div className="rounded-card flex flex-col gap-4 border border-black/10 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
                      <p className="font-montserrat text-body text-gray-900">
                        {t(
                          'Votre profil est complet : vous pouvez reprendre votre réservation.'
                        )}
                      </p>
                      <PillButton href={returnTo}>{t('Continuer')}</PillButton>
                    </div>
                  )}
                </div>
              ) : null}

              {profileError ? (
                <div className="flex flex-col gap-4 pb-8">
                  <Notice tone="error">
                    {profileErrorMessage(profileError, t)}
                  </Notice>
                  {profileError.code !== 'NOT_CONFIGURED' ? (
                    <PillButton
                      variant="outline"
                      tone="dark"
                      onClick={() => controller.retry()}
                      disabled={state.profile.status === 'loading'}
                      className="self-start"
                    >
                      {t('Réessayer')}
                    </PillButton>
                  ) : null}
                </div>
              ) : null}

              {!profile && !profileError ? (
                <p
                  role="status"
                  className="font-montserrat text-body pb-8 text-gray-800"
                >
                  {t('Chargement de votre profil…')}
                </p>
              ) : null}

              {profile && needsVerification ? (
                <div className="rounded-card mb-8 flex flex-col gap-4 border border-black/10 bg-white p-6">
                  <h2 className="font-montserrat text-body-lg font-semibold text-gray-900">
                    {t('Confirmez votre adresse e-mail')}
                  </h2>
                  <p className="font-montserrat text-body text-gray-800">
                    {t(
                      'Un lien de confirmation a été envoyé à {email}. Après l’avoir ouvert, revenez ici et actualisez votre statut.',
                      { email: profile.email }
                    )}
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <PillButton
                      onClick={() =>
                        run('refresh', () => controller.refreshVerification())
                      }
                      disabled={pending !== null}
                      aria-busy={pending === 'refresh'}
                      className="disabled:opacity-60"
                    >
                      {pending === 'refresh'
                        ? t('Vérification…')
                        : t('J’ai confirmé')}
                    </PillButton>
                    <PillButton
                      variant="text"
                      onClick={() =>
                        run('resend', async () => {
                          await controller.resendVerification();
                          setMessage({
                            tone: 'info',
                            text: t('E-mail de confirmation renvoyé.'),
                          });
                        })
                      }
                      disabled={pending !== null}
                      className="self-start disabled:opacity-60 sm:self-auto"
                    >
                      {pending === 'resend'
                        ? t('Envoi…')
                        : t('Renvoyer l’e-mail')}
                    </PillButton>
                  </div>
                  <div role="status" className="empty:hidden">
                    {message ? (
                      <Notice tone={message.tone}>{message.text}</Notice>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {profile ? (
                <div className="flex flex-col">
                  <Section
                    id="profil"
                    title={t('Coordonnées')}
                    intro={t(
                      'Votre nom et votre téléphone sont nécessaires pour réserver.'
                    )}
                  >
                    <ContactForm
                      profile={profile}
                      onSave={(changes) => controller.updateProfile(changes)}
                    />
                  </Section>

                  {user?.email ? (
                    <PasswordSection
                      user={user}
                      onAdd={(password) => controller.addPassword(password)}
                      onChange={(values) => controller.changePassword(values)}
                      Section={Section}
                    />
                  ) : null}

                  <NewsletterSection
                    marketing={view.marketing}
                    email={profile.email}
                    available={marketingAvailability({
                      status: state.profile.status,
                      data: view,
                    })}
                    emailVerified={profile.emailVerified === true}
                    onSubscribe={(version) =>
                      controller.subscribeMarketing(version)
                    }
                    onUnsubscribe={() => controller.unsubscribeMarketing()}
                    Section={Section}
                  />
                </div>
              ) : null}

              <div className="border-t border-black/10">
                <AccountActions
                  controller={controller}
                  isAdmin={status === 'admin'}
                />
              </div>
            </div>
          );
        }}
      </AccountShell>
    </UnsavedChanges>
  );
}
