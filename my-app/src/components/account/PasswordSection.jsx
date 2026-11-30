'use client';

import { useId, useRef, useState } from 'react';

import AccountButton from '@/components/account/AccountButton';
import { useReportDirty } from '@/components/account/UnsavedChanges';
import StatusMessage from '@/components/ui/StatusMessage';
import TextField from '@/components/ui/TextField';
import { useT } from '@/i18n/client';
import {
  isWrongPassword,
  passwordErrors,
  passwordMode,
} from '@/lib/account/password';

const EMPTY = { current: '', password: '', repeat: '' };

/** Figma « Tag » (929:1573): sign-in method in the « Адреса входу » row. */
function Tag({ children }) {
  return (
    <span className="border-secondary-200 font-montserrat inline-flex h-[22px] items-center rounded-lg border bg-white px-2 text-[0.6875rem] leading-normal font-semibold tracking-[0.06em] whitespace-nowrap text-gray-900 uppercase">
      {children}
    </span>
  );
}

/** Figma « Login row » (929:1663): beige, radius 12, sign-in methods. */
function LoginRow({ email, hasGoogle, hasPassword }) {
  const t = useT();
  return (
    <div className="bg-secondary-100 font-montserrat text-body-sm flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl px-4 py-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- 20 px Figma icon */}
      <img
        src="/icons/account/mail.svg"
        alt=""
        width={20}
        height={20}
        className="size-5 shrink-0"
      />
      <span className="text-gray-800">{t('Adresse de connexion :')}</span>
      <span className="min-w-0 break-all text-gray-900">{email}</span>
      {hasGoogle ? <Tag>Google</Tag> : null}
      {hasPassword ? <Tag>{t('Mot de passe')}</Tag> : null}
    </div>
  );
}

/** Password input with the eye button (Figma 932:2596). */
function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  autoComplete,
}) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <TextField
      id={id}
      label={label}
      type={shown ? 'text' : 'password'}
      autoComplete={autoComplete}
      value={value}
      onChange={onChange}
      error={error}
      hint={hint}
      action={
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-pressed={shown}
          aria-label={
            shown ? t('Masquer le mot de passe') : t('Afficher le mot de passe')
          }
          className="focus-visible:outline-third-200 -my-2 flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 24 px Figma icon */}
          <img
            src={
              shown ? '/icons/account/eye-off.svg' : '/icons/account/eye.svg'
            }
            alt=""
            width={24}
            height={24}
            className="size-6"
          />
        </button>
      }
    />
  );
}

/**
 * « Пароль » of /compte (Figma 931:1698, states 932:2499–2797). The form
 * depends on the sign-in methods of the account (lib/account/password.js):
 * add a password to a Google account, or change it.
 */
export default function PasswordSection({ user, onAdd, onChange, Section }) {
  const t = useT();
  const { mode, asksCurrent, hasGoogle, hasPassword } = passwordMode(
    user.providers
  );
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null); // 'added' | 'changed' | 'error'
  const [pending, setPending] = useState(false);
  const busyRef = useRef(false);
  const ids = { current: useId(), password: useId(), repeat: useId() };
  const changed = Boolean(form.current || form.password || form.repeat);
  useReportDirty('password', changed);

  const update = (field) => (event) => {
    setForm((value) => ({ ...value, [field]: event.target.value }));
    setErrors((value) => ({ ...value, [field]: undefined }));
    setMessage(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busyRef.current || !changed) return;
    const local = passwordErrors(form, { asksCurrent }, t);
    setErrors(local);
    const first = ['current', 'password', 'repeat'].find((key) => local[key]);
    if (first) {
      document.getElementById(ids[first])?.focus();
      return;
    }

    busyRef.current = true;
    setPending(true);
    setMessage(null);
    try {
      if (mode === 'add') {
        await onAdd(form.password);
        setMessage('added');
      } else {
        await onChange({
          current: asksCurrent ? form.current : null,
          password: form.password,
        });
        setMessage('changed');
      }
      setForm(EMPTY);
    } catch (error) {
      if (isWrongPassword(error)) {
        setErrors({ current: t('Mot de passe actuel incorrect.') });
        document.getElementById(ids.current)?.focus();
      } else if (error?.code === 'auth/popup-closed-by-user') {
        // The Google confirmation was closed: nothing changed, no message.
      } else {
        setMessage('error');
      }
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  const hint = t('Au moins 8 caractères, dont une lettre et un chiffre.');

  return (
    <Section
      id="mot-de-passe"
      title={t('Mot de passe')}
      intro={
        mode === 'add'
          ? t(
              'Ajoutez un mot de passe pour vous connecter aussi avec votre adresse e-mail.'
            )
          : asksCurrent
            ? t(
                'Pour changer de mot de passe, saisissez le mot de passe actuel, puis le nouveau.'
              )
            : t(
                'Pour changer de mot de passe, saisissez le nouveau et répétez-le.'
              )
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-8">
        <div className="flex flex-col gap-6">
          <LoginRow
            email={user.email}
            hasGoogle={hasGoogle}
            hasPassword={hasPassword}
          />
          {/* Lets password managers file the new password under the address. */}
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={user.email ?? ''}
            readOnly
            hidden
          />
          {asksCurrent ? (
            <PasswordField
              id={ids.current}
              label={t('Mot de passe actuel')}
              autoComplete="current-password"
              value={form.current}
              onChange={update('current')}
              error={errors.current}
            />
          ) : null}
          <PasswordField
            id={ids.password}
            label={
              mode === 'add' ? t('Mot de passe') : t('Nouveau mot de passe')
            }
            autoComplete="new-password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            hint={hint}
          />
          <PasswordField
            id={ids.repeat}
            label={
              mode === 'add'
                ? t('Répétez le mot de passe')
                : t('Répétez le nouveau mot de passe')
            }
            autoComplete="new-password"
            value={form.repeat}
            onChange={update('repeat')}
            error={errors.repeat}
          />
        </div>
        <div className="flex flex-col items-start gap-3">
          <AccountButton
            type="submit"
            disabled={!changed || pending}
            busy={pending}
          >
            {pending
              ? t('Enregistrement…')
              : mode === 'add'
                ? t('Ajouter un mot de passe')
                : t('Changer le mot de passe')}
          </AccountButton>
          <div role="status" className="w-full empty:hidden">
            {message === 'added' ? (
              <StatusMessage type="success">
                {t('Le mot de passe a bien été ajouté.')}
              </StatusMessage>
            ) : null}
            {message === 'changed' ? (
              <StatusMessage type="success">
                {t('Le mot de passe a bien été modifié.')}
              </StatusMessage>
            ) : null}
            {message === 'error' ? (
              <StatusMessage type="error">
                {t('Impossible d’enregistrer les modifications. Réessayez.')}
              </StatusMessage>
            ) : null}
          </div>
        </div>
      </form>
    </Section>
  );
}
