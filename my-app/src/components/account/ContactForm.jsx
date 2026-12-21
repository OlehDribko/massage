'use client';

import { useId, useRef, useState } from 'react';

import AccountButton from '@/components/account/AccountButton';
import { useReportDirty } from '@/components/account/UnsavedChanges';
import StatusMessage from '@/components/ui/StatusMessage';
import TextField from '@/components/ui/TextField';
import { useT } from '@/i18n/client';
import {
  profileChanges,
  profileServerErrors,
  validateName,
  validatePhone,
} from '@/lib/account/profile';
import { focusFirstError } from '@/lib/focusFirstError';

/**
 * « Контактні дані » of /compte (Figma 931:1666, states 932:2321–2461):
 * name and phone (PATCH /api/me). « Зберегти » is active only after a
 * change; field errors under the fields; the result under the button.
 */
export default function ContactForm({ profile, onSave }) {
  const t = useT();
  const [form, setForm] = useState({
    name: profile.name ?? '',
    phone: profile.phone ?? '',
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null); // 'success' | 'error'
  const [pending, setPending] = useState(false);
  const busyRef = useRef(false);
  const ids = { name: useId(), phone: useId() };
  const changed = profileChanges(profile, form) !== null;
  useReportDirty('contact', changed);

  const update = (field) => (event) => {
    setForm((value) => ({ ...value, [field]: event.target.value }));
    setErrors((value) => ({ ...value, [field]: undefined }));
    setMessage(null);
  };

  const formRef = useRef(null);
  const submit = async (event) => {
    event.preventDefault();
    if (busyRef.current || !changed) return;
    const local = {};
    if (!form.name.trim()) {
      local.name = t('Saisissez votre nom et prénom.');
    } else if (validateName(form.name, t)) {
      local.name = validateName(form.name, t);
    }
    if (validatePhone(form.phone, t)) {
      local.phone = t(
        'Saisissez le numéro au format international, par exemple +33612345678.'
      );
    }
    setErrors(local);
    if (Object.keys(local).length) {
      focusFirstError(formRef);
      return;
    }

    busyRef.current = true;
    setPending(true);
    setMessage(null);
    try {
      const view = await onSave(profileChanges(profile, form));
      setForm({
        name: view.profile.name ?? '',
        phone: view.profile.phone ?? '',
      });
      setMessage('success');
    } catch (error) {
      const fields = profileServerErrors(error, t);
      setErrors(fields);
      if (!Object.keys(fields).length) setMessage('error');
      focusFirstError(formRef);
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-8"
    >
      <div className="flex flex-col gap-6">
        <TextField
          id={ids.name}
          label={t('Nom et prénom')}
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={update('name')}
          error={errors.name}
          maxLength={80}
        />
        <TextField
          id={ids.phone}
          label={t('Numéro de téléphone')}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          value={form.phone}
          onChange={update('phone')}
          error={errors.phone}
          hint={t(
            'Saisissez le numéro au format international, par exemple +33…'
          )}
        />
      </div>
      <div className="flex flex-col items-start gap-3">
        <AccountButton
          type="submit"
          disabled={!changed || pending}
          busy={pending}
        >
          {pending ? t('Enregistrement…') : t('Enregistrer')}
        </AccountButton>
        <div role="status" className="w-full empty:hidden">
          {message === 'success' ? (
            <StatusMessage type="success">
              {t('Vos données ont bien été enregistrées.')}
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
  );
}
