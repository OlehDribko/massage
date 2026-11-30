/*
 * Password block of /compte (designer mock-up « Мій профіль », 931:1628):
 * - no password yet (Google account) → « add »: password + repeat;
 * - a password and Google → « change »: new + repeat;
 * - a password only → « change »: current + new + repeat (Firebase asks the
 *   current one again before the change).
 * A password: at least 8 characters with a letter and a digit.
 * Pure — tested with `node --test`.
 */

import { frenchT } from '../../i18n/translate.js';

export const MIN_PASSWORD_LENGTH = 8;

/** 'add' | 'change' and whether the current password is asked. */
export function passwordMode(providers = []) {
  const hasPassword = providers.includes('password');
  const hasGoogle = providers.includes('google.com');
  return {
    mode: hasPassword ? 'change' : 'add',
    asksCurrent: hasPassword && !hasGoogle,
    hasPassword,
    hasGoogle,
  };
}

export function isStrongPassword(value) {
  return (
    value.length >= MIN_PASSWORD_LENGTH &&
    /\p{L}/u.test(value) &&
    /\d/.test(value)
  );
}

/**
 * Field errors of the form `{ current?, password, repeat }` (the keys that
 * are wrong only). `asksCurrent`: the current password is required.
 */
export function passwordErrors(
  form,
  { asksCurrent = false } = {},
  t = frenchT
) {
  const errors = {};
  if (asksCurrent && !form.current) {
    errors.current = t('Saisissez votre mot de passe actuel.');
  }
  if (!isStrongPassword(form.password)) {
    errors.password = t(
      'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.'
    );
  }
  if (!form.repeat) {
    errors.repeat = t('Répétez le mot de passe.');
  } else if (form.repeat !== form.password) {
    errors.repeat = t('Les mots de passe ne correspondent pas.');
  }
  return errors;
}

/** Firebase errors of a wrong current password (both SDK spellings). */
export function isWrongPassword(error) {
  return (
    error?.code === 'auth/wrong-password' ||
    error?.code === 'auth/invalid-credential' ||
    error?.code === 'auth/invalid-login-credentials'
  );
}
