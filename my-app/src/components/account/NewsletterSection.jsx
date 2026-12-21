'use client';

import { useEffect, useId, useRef, useState } from 'react';

import AccountButton from '@/components/account/AccountButton';
import { useReportDirty } from '@/components/account/UnsavedChanges';
import ConsentText from '@/components/marketing/ConsentText';
import StatusMessage from '@/components/ui/StatusMessage';
import { MARKETING_CONSENT } from '@/config/marketing';
import { useT } from '@/i18n/client';
import {
  marketingErrorMessage,
  subscriptionState,
  waitText,
} from '@/lib/marketing';
import { focusFirstError } from '@/lib/focusFirstError';

/**
 * « Розсилка » of /compte (Figma 931:1746, states 932:2849 / 939:2942): a
 * checkbox saved with its own « Зберегти ».
 * - ticked + saved → POST /api/me/marketing/subscription; the subscription
 *   starts once the link of the confirmation email is opened — until then
 *   a note under the checkbox says so (decision of 2026-11-30);
 * - unticked + saved → DELETE.
 * The text under the checkbox is the approved consent text with its
 * version (config/marketing.js): it is not replaced without a new version
 * in the backend.
 * `available`: 'on' | 'off' | 'unknown' — subscribing only when 'on'.
 */
export default function NewsletterSection({
  marketing,
  email,
  available,
  emailVerified,
  onSubscribe,
  onUnsubscribe,
  Section,
}) {
  const t = useT();
  const state = subscriptionState(marketing);
  // An unverified address gets a confirmation link and no status back:
  // remembered here until the profile shows the subscription.
  const [mailSent, setMailSent] = useState(false);
  const awaitingMail =
    state !== 'subscribed' && (state === 'pending' || mailSent);
  const wanted = state === 'subscribed' || awaitingMail;
  const [draft, setDraft] = useState(null); // null = the saved state
  const checked = draft ?? wanted;
  const [pending, setPending] = useState(null); // 'save' | 'resend'
  const [message, setMessage] = useState(null); // { type, text }
  const [wait, setWait] = useState(null); // seconds before « send again »
  const busyRef = useRef(false);
  const ids = { box: useId(), help: useId() };
  const changed = checked !== wanted;
  useReportDirty('newsletter', changed);

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(null), wait * 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const formRef = useRef(null);
  const run = async (kind, task) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPending(kind);
    setMessage(null);
    try {
      await task();
      setDraft(null);
    } catch (error) {
      if (error?.retryAfterSeconds) setWait(error.retryAfterSeconds);
      setMessage({ type: 'error', text: marketingErrorMessage(error, t) });
      focusFirstError(formRef);
    } finally {
      busyRef.current = false;
      setPending(null);
    }
  };

  const saved = () =>
    setMessage({
      type: 'success',
      text: t('Vos préférences de newsletter ont bien été enregistrées.'),
    });

  const subscribe = (kind) =>
    run(kind, async () => {
      const result = await onSubscribe(MARKETING_CONSENT.version);
      if (result?.retryAfterSeconds) setWait(result.retryAfterSeconds);
      if (['confirmation_sent', 'no_action'].includes(result?.outcome)) {
        setMailSent(true);
      }
      saved();
    });

  const save = (event) => {
    event.preventDefault();
    if (!changed) return;
    if (checked) subscribe('save');
    else
      run('save', async () => {
        await onUnsubscribe();
        setMailSent(false);
        saved();
      });
  };

  const canSubscribe = available === 'on';
  // Unsubscribing needs a verified email (403 EMAIL_NOT_VERIFIED otherwise).
  const canUnsubscribe = wanted && emailVerified;
  const showForm = canSubscribe || canUnsubscribe;

  return (
    <Section
      id="newsletter"
      title={t('Newsletter')}
      intro={
        state === 'subscribed'
          ? t('Vous êtes inscrit·e à la newsletter.')
          : state
            ? t('Vous n’êtes pas inscrit·e à la newsletter.')
            : t(
                'Le statut de la newsletter s’affiche une fois votre adresse e-mail confirmée.'
              )
      }
    >
      {available === 'off' && !wanted ? (
        <p className="font-montserrat text-body-sm text-gray-800">
          {t('L’inscription à la newsletter n’est pas encore ouverte.')}
        </p>
      ) : null}

      {showForm ? (
        <form
          ref={formRef}
          noValidate
          onSubmit={save}
          className="flex flex-col gap-8"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="relative mt-0.5 flex size-5 shrink-0">
                <input
                  id={ids.box}
                  type="checkbox"
                  checked={checked}
                  disabled={
                    pending !== null ||
                    (!checked && !canSubscribe) ||
                    (checked && wanted && !canUnsubscribe)
                  }
                  onChange={(event) => {
                    setDraft(
                      event.target.checked === wanted
                        ? null
                        : event.target.checked
                    );
                    setMessage(null);
                  }}
                  aria-describedby={ids.help}
                  className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                {/* eslint-disable-next-line @next/next/no-img-element -- DS checkbox icon */}
                <img
                  src={
                    checked
                      ? '/icons/account/checkbox-selected.svg'
                      : '/icons/account/checkbox-empty.svg'
                  }
                  alt=""
                  width={20}
                  height={20}
                  className="peer-focus-visible:outline-third-200 pointer-events-none size-5 rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50"
                />
              </span>
              <div className="font-montserrat flex min-w-0 flex-1 flex-col gap-1">
                <label
                  htmlFor={ids.box}
                  className="text-body text-secondary-900 cursor-pointer tracking-[0.01em]"
                >
                  {t('Recevoir les actualités et les offres')}
                </label>
                <p id={ids.help} className="text-body-sm text-gray-800">
                  <ConsentText />
                </p>
              </div>
            </div>
            {awaitingMail && !changed ? (
              <StatusMessage type="mail">
                {t(
                  'Confirmez votre inscription avec le lien de l’e-mail envoyé à {email}.',
                  { email }
                )}
              </StatusMessage>
            ) : null}
          </div>

          <div className="flex flex-col items-start gap-3">
            <div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <AccountButton
                type="submit"
                disabled={!changed || pending !== null}
                busy={pending === 'save'}
              >
                {pending === 'save' ? t('Enregistrement…') : t('Enregistrer')}
              </AccountButton>
              {awaitingMail && canSubscribe && !changed ? (
                <button
                  type="button"
                  onClick={() => subscribe('resend')}
                  disabled={pending !== null || wait !== null}
                  className="font-montserrat text-body-sm text-third-200 hover:text-third-900 self-center underline underline-offset-2 disabled:opacity-50 sm:self-auto"
                >
                  {pending === 'resend'
                    ? t('Envoi…')
                    : t('Renvoyer l’e-mail de confirmation')}
                </button>
              ) : null}
            </div>
            {wait !== null && awaitingMail ? (
              <p className="font-montserrat text-body-sm text-gray-800">
                {t('Nouvel envoi possible {wait}.', {
                  wait: waitText(wait, t),
                })}
              </p>
            ) : null}
            <div role="status" className="w-full empty:hidden">
              {message ? (
                <StatusMessage type={message.type}>
                  {message.text}
                </StatusMessage>
              ) : null}
            </div>
          </div>
        </form>
      ) : null}
    </Section>
  );
}
