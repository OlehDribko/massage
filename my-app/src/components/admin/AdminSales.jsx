'use client';

import { useId, useMemo, useRef, useState } from 'react';

import AdminShell, { AdminError } from '@/components/admin/AdminShell';
import { useAccountData } from '@/components/auth/useAccountData';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DateField from '@/components/ui/DateField';
import Notice from '@/components/ui/Notice';
import PillButton from '@/components/ui/PillButton';
import StatusBadge from '@/components/ui/StatusBadge';
import { CATEGORIES, SERVICE_GROUPS } from '@/content/services';
import { useFormat, useServiceName, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import { createBlockIntent } from '@/lib/admin/blocks';
import {
  ADMIN_SERVICES_PATH,
  SALES_PATH,
  SALE_END_ROUTE,
  SALE_ROUTE,
  SALE_STATUSES,
  applyPercent,
  blockingSale,
  createSalesBody,
  currentSales,
  finishedSales,
  hasErrors,
  newSaleForm,
  saleEndPath,
  saleErrorMessage,
  saleErrorsFrom,
  saleIsStale,
  salePath,
  selectedServices,
  validateSaleForm,
} from '@/lib/admin/sales';
import { validatorFor } from '@/lib/api/contract';
import { OTHERS, buildCatalog, catalogSections } from '@/lib/booking/catalog';
import { isRetryable } from '@/lib/booking/labels';
import { studioToday } from '@/lib/format';

const checkServices = validatorFor('adminServices');
const checkSales = validatorFor('adminSales');
const checkSale = validatorFor('adminSale');
const checkDeleted = validatorFor('adminSaleDeleted');

const PANEL =
  'rounded-panel flex flex-col gap-5 border border-black/10 bg-white p-5 sm:p-6';
const HEADING = 'font-faustina text-third-900 text-[1.75rem] leading-tight';
const INPUT =
  'font-montserrat text-body focus:border-third-200 focus:ring-third-200/30 min-h-11 rounded-xl border bg-white px-3 text-gray-900 focus:ring-2 focus:outline-none';

/** Name · duration of one service, in the admin language. */
function useServiceLabel() {
  const serviceName = useServiceName();
  const { formatDuration } = useFormat();
  return (service) =>
    `${serviceName(service)} · ${formatDuration(service.durationMinutes)}`;
}

function Prices({ regularCents, saleCents }) {
  const { formatPrice } = useFormat();
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <s className="text-gray-800">{formatPrice(regularCents)}</s>
      <span className="text-third-900 font-medium">
        {formatPrice(saleCents)}
      </span>
    </span>
  );
}

/* --- Running and planned offers -------------------------------------------- */

function SaleRow({ row, onAction }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const label = useServiceLabel();
  const { sale, service } = row;
  const status = SALE_STATUSES[sale.status] ?? SALE_STATUSES.finished;
  return (
    <li className="rounded-panel grid gap-4 border border-black/10 bg-white p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
      <div className="font-montserrat flex min-w-0 flex-col gap-1.5">
        <p className="font-faustina text-third-900 text-[1.375rem] leading-tight">
          {label(service)}
        </p>
        <p className="text-body">
          <Prices
            regularCents={service.priceCents}
            saleCents={sale.salePriceCents}
          />
        </p>
        <p className="text-body-sm text-gray-800">
          {t('Du {start} au {end} inclus', {
            start: formatLocalDate(sale.startsOn, { year: true }),
            end: formatLocalDate(sale.endsOn, { year: true }),
          })}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
        <StatusBadge tone={status.tone}>{t(status.label)}</StatusBadge>
        {sale.status === 'active' ? (
          <PillButton
            variant="outline"
            tone="dark"
            size="sm"
            onClick={() => onAction({ kind: 'end', row })}
          >
            {t('Annuler l’offre')}
          </PillButton>
        ) : sale.status === 'scheduled' ? (
          <PillButton
            variant="outline"
            tone="dark"
            size="sm"
            onClick={() => onAction({ kind: 'delete', row })}
          >
            {t('Supprimer')}
          </PillButton>
        ) : null}
      </div>
    </li>
  );
}

function SaleActionDialog({ action, controller, onClose, onDone }) {
  const t = useT();
  const { formatLocalDate, formatPrice } = useFormat();
  const label = useServiceLabel();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const busy = useRef(false);
  const row = action?.row;

  const confirm = async () => {
    if (!row || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      if (action.kind === 'end') {
        await controller.api(saleEndPath(row.sale.id), {
          method: 'POST',
          validate: checkSale,
          route: SALE_END_ROUTE,
        });
      } else {
        await controller.api(salePath(row.sale.id), {
          method: 'DELETE',
          validate: checkDeleted,
          route: SALE_ROUTE,
        });
      }
      onDone(action.kind === 'end' ? 'ended' : 'deleted');
    } catch (caught) {
      setError(caught);
      if (saleIsStale(caught)) onDone(null);
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const close = () => {
    setError(null);
    onClose();
  };

  const ending = action?.kind === 'end';
  return (
    <ConfirmDialog
      open={Boolean(row)}
      title={ending ? t('Annuler cette offre ?') : t('Supprimer cette offre ?')}
      confirmLabel={
        ending ? t('Oui, annuler l’offre') : t('Oui, supprimer l’offre')
      }
      pending={pending}
      error={error ? saleErrorMessage(error, t) : null}
      onConfirm={confirm}
      onClose={close}
    >
      {row ? (
        <p>
          {ending
            ? t(
                'L’offre sur « {service} » s’arrête maintenant : les nouvelles réservations seront au prix habituel ({price}). Les rendez-vous déjà pris gardent leur prix.',
                {
                  service: label(row.service),
                  price: formatPrice(row.service.priceCents),
                }
              )
            : t(
                'L’offre du {start} au {end} sur « {service} » sera supprimée. Elle n’a pas encore commencé : aucun rendez-vous n’est concerné.',
                {
                  service: label(row.service),
                  start: formatLocalDate(row.sale.startsOn),
                  end: formatLocalDate(row.sale.endsOn),
                }
              )}
        </p>
      ) : null}
    </ConfirmDialog>
  );
}

/* --- New offer -------------------------------------------------------------- */

function ServiceRow({ service, form, errors, onRow }) {
  const t = useT();
  const { formatDuration, formatLocalDate, formatPrice } = useFormat();
  const checkId = useId();
  const priceId = useId();
  const errorId = useId();
  const blocking = blockingSale(service, form.startsOn, form.endsOn);
  const row = form.rows[service.id] ?? { on: false, price: '' };
  const error = errors.rows?.[service.id];
  const note = blocking
    ? t('Offre déjà prévue du {start} au {end} : annulez-la d’abord.', {
        start: formatLocalDate(blocking.startsOn),
        end: formatLocalDate(blocking.endsOn),
      })
    : null;

  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <input
          id={checkId}
          type="checkbox"
          checked={Boolean(row.on) && !blocking}
          disabled={Boolean(blocking)}
          onChange={(event) =>
            onRow(service.id, { ...row, on: event.target.checked })
          }
          className="accent-third-900 size-5 disabled:opacity-40"
        />
        <label
          htmlFor={checkId}
          className={`font-montserrat text-body flex min-w-0 flex-wrap items-baseline gap-x-3 ${blocking ? 'text-gray-800' : 'text-gray-900'}`}
        >
          <span className="font-medium">
            {formatDuration(service.durationMinutes)}
          </span>
          <span className="text-body-sm text-gray-800">
            {t('prix habituel {price}', {
              price: formatPrice(service.priceCents),
            })}
          </span>
        </label>
        <div className="flex items-center gap-2">
          <label htmlFor={priceId} className="sr-only">
            {t('Prix de l’offre, {duration}', {
              duration: formatDuration(service.durationMinutes),
            })}
          </label>
          <input
            id={priceId}
            inputMode="decimal"
            autoComplete="off"
            disabled={Boolean(blocking)}
            value={row.price}
            placeholder="—"
            aria-invalid={error ? true : undefined}
            aria-describedby={error || note ? errorId : undefined}
            onChange={(event) =>
              onRow(service.id, {
                on: event.target.value.trim() !== '',
                price: event.target.value,
              })
            }
            className={`${INPUT} w-24 text-right disabled:bg-black/5 ${error ? 'border-error' : 'border-black/20'}`}
          />
          <span aria-hidden className="font-montserrat text-body text-gray-800">
            €
          </span>
        </div>
      </div>
      {error || note ? (
        <p
          id={errorId}
          className={`font-montserrat text-body-sm pl-8 ${error ? 'text-error' : 'text-gray-800'}`}
        >
          {error ?? note}
        </p>
      ) : null}
    </li>
  );
}

function CategoryBlock({ section, title, form, errors, onRow, onPercent }) {
  const t = useT();
  const serviceName = useServiceName();
  const services = section.items.flatMap((prestation) => prestation.variants);
  const percent = Number(form.percent);
  const canApply = Number.isFinite(percent) && percent > 0 && percent < 100;
  return (
    <section className={PANEL} aria-label={title}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-faustina text-third-900 text-[1.5rem] leading-tight">
          {title}
        </h3>
        <PillButton
          variant="outline"
          tone="dark"
          size="sm"
          disabled={!canApply}
          onClick={() => onPercent(services)}
          className="disabled:opacity-40"
        >
          {t('−{percent} % sur la catégorie', {
            percent: canApply ? percent : '…',
          })}
        </PillButton>
      </div>
      <ul className="flex flex-col divide-y divide-black/10">
        {section.items.map((prestation) => (
          <li key={prestation.key} className="flex flex-col pt-3 first:pt-0">
            <p className="font-montserrat text-body font-medium text-gray-900">
              {serviceName({ key: prestation.key, name: prestation.name })}
            </p>
            <ul className="flex flex-col">
              {prestation.variants.map((service) => (
                <ServiceRow
                  key={service.id}
                  service={service}
                  form={form}
                  errors={errors}
                  onRow={onRow}
                />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewSaleForm({ services, controller, onCreated }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const [today] = useState(() => studioToday());
  const [form, setForm] = useState(() => newSaleForm(today));
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState(null); // { error, items }
  const [pending, setPending] = useState(false);
  const [intent] = useState(() => createBlockIntent());
  const busy = useRef(false);
  const percentId = useId();
  const ids = { startsOn: useId(), endsOn: useId() };

  const sections = useMemo(
    () => catalogSections(buildCatalog(services, SERVICE_GROUPS), CATEGORIES),
    [services]
  );

  const hints = touched
    ? validateSaleForm(form, services, today, t)
    : { rows: {} };
  const server = failure
    ? saleErrorsFrom(failure.error, failure.items, t, (date) =>
        formatLocalDate(date)
      )
    : { rows: {} };
  const errors = {
    ...server,
    ...hints,
    rows: { ...server.rows, ...hints.rows },
  };
  const chosen = selectedServices(form, services).filter(
    (service) => !blockingSale(service, form.startsOn, form.endsOn)
  );

  const change = (next) => {
    setForm(next);
    if (failure && !isRetryable(failure.error)) setFailure(null);
  };
  const setField = (field) => (value) => change({ ...form, [field]: value });
  const setRow = (id, row) =>
    change({ ...form, rows: { ...form.rows, [id]: row } });

  const submit = async (event) => {
    event.preventDefault();
    setTouched(true);
    const found = validateSaleForm(form, services, today, t);
    if (hasErrors(found) || busy.current) return;
    const body = createSalesBody(form, services);
    busy.current = true;
    setPending(true);
    setFailure(null);
    try {
      const answer = await controller.api(SALES_PATH, {
        method: 'POST',
        headers: { 'Idempotency-Key': intent.keyFor(body) },
        body,
        validate: checkSales,
        route: SALES_PATH,
      });
      intent.settle(null);
      setForm(newSaleForm(today));
      setTouched(false);
      onCreated(answer.sales.length);
    } catch (error) {
      intent.settle(error);
      setFailure({ error, items: body.items });
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const titleOf = (key) =>
    key === OTHERS
      ? t('Autres prestations')
      : t(CATEGORIES.find((category) => category.key === key)?.label ?? key);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className={HEADING}>{t('Nouvelle offre de saison')}</h2>
        <p className="font-montserrat text-body max-w-3xl text-gray-800">
          {t(
            'Choisissez les dates, puis les prestations et leur prix. Sur le site, les clients voient « Offre de saison » et le prix habituel barré. Le prix est fixé au moment de la réservation : les rendez-vous déjà pris gardent leur prix.'
          )}
        </p>
      </div>

      <div className={PANEL}>
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex flex-col gap-1.5">
            <DateField
              buttonId={ids.startsOn}
              label={t('Du')}
              value={form.startsOn}
              today={today}
              min={today}
              invalid={Boolean(errors.startsOn)}
              onChange={setField('startsOn')}
            />
            {errors.startsOn ? (
              <p className="font-montserrat text-body-sm text-error">
                {errors.startsOn}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <DateField
              buttonId={ids.endsOn}
              label={t('Au (inclus)')}
              value={form.endsOn}
              today={today}
              min={form.startsOn || today}
              invalid={Boolean(errors.endsOn)}
              onChange={setField('endsOn')}
            />
            {errors.endsOn ? (
              <p className="font-montserrat text-body-sm text-error">
                {errors.endsOn}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={percentId}
              className="font-montserrat text-label-sm font-medium text-gray-800 uppercase"
            >
              {t('Remise par catégorie, %')}
            </label>
            <input
              id={percentId}
              type="number"
              min="1"
              max="99"
              step="1"
              value={form.percent}
              onChange={(event) => setField('percent')(event.target.value)}
              className={`${INPUT} w-24 border-black/20`}
            />
          </div>
        </div>
        <p className="font-montserrat text-xs text-gray-800">
          {t(
            'Dates du cabinet (heure de Paris), du premier jour 00:00 au dernier jour 24:00. Le bouton de remise arrondit chaque prix à l’euro ; chaque prix reste modifiable.'
          )}
        </p>
      </div>

      {sections.map((section) => (
        <CategoryBlock
          key={section.key}
          section={section}
          title={titleOf(section.key)}
          form={form}
          errors={errors}
          onRow={setRow}
          onPercent={(list) => change(applyPercent(form, list))}
        />
      ))}

      <div className="flex flex-col gap-4">
        {errors.form ? <Notice tone="error">{errors.form}</Notice> : null}
        {failure ? (
          <Notice tone="error">{saleErrorMessage(failure.error, t)}</Notice>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-montserrat text-body text-gray-800" role="status">
            {t('{n} prestation sélectionnée|{n} prestations sélectionnées', {
              n: chosen.length,
            })}
          </p>
          <PillButton
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="disabled:opacity-60 max-sm:w-full"
          >
            {pending
              ? t('Un instant…')
              : failure && isRetryable(failure.error)
                ? t('Réessayer')
                : t('Lancer l’offre')}
          </PillButton>
        </div>
      </div>
    </form>
  );
}

/* --- Page ------------------------------------------------------------------- */

function Sales({ enabled, controller }) {
  const t = useT();
  const { status, data, error, reload } = useAccountData(
    enabled ? ADMIN_SERVICES_PATH : null,
    { enabled, validate: checkServices }
  );
  const [action, setAction] = useState(null);
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);

  if (status === 'loading' || status === 'idle') {
    return (
      <p role="status" className="font-montserrat text-body text-gray-800">
        {t('Chargement des offres…')}
      </p>
    );
  }
  if (status === 'error' && !data) {
    return (
      <AdminError
        error={error}
        onRetry={reload}
        message={saleErrorMessage(error, t)}
      />
    );
  }

  const services = data.services;
  const current = currentSales(services);
  const finished = finishedSales(services);

  return (
    <div className="flex flex-col gap-12">
      {done ? (
        <div role="status">
          <Notice>
            {done.kind === 'created'
              ? t(
                  'Offre lancée pour {n} prestation.|Offre lancée pour {n} prestations.',
                  {
                    n: done.n,
                  }
                )
              : done.kind === 'ended'
                ? t('L’offre est annulée.')
                : t('L’offre est supprimée.')}
          </Notice>
        </div>
      ) : null}

      <section className="flex flex-col gap-5">
        <h2 className={HEADING}>{t('Offres en cours et programmées')}</h2>
        {current.length ? (
          <ul className="flex flex-col gap-3">
            {current.map((row) => (
              <SaleRow key={row.sale.id} row={row} onAction={setAction} />
            ))}
          </ul>
        ) : (
          <p className="font-montserrat text-body text-gray-800">
            {t('Aucune offre en cours ni programmée.')}
          </p>
        )}
      </section>

      <NewSaleForm
        key={formKey}
        services={services}
        controller={controller}
        onCreated={(n) => {
          setDone({ kind: 'created', n });
          setFormKey((value) => value + 1);
          reload();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {finished.length ? (
        <details className="group flex flex-col gap-4">
          <summary className="font-montserrat text-body hover:text-third-200 cursor-pointer font-medium text-gray-900">
            {t('Offres terminées ({n})', { n: finished.length })}
          </summary>
          <ul className="mt-4 flex flex-col gap-3">
            {finished.map((row) => (
              <SaleRow key={row.sale.id} row={row} onAction={setAction} />
            ))}
          </ul>
        </details>
      ) : null}

      <SaleActionDialog
        action={action}
        controller={controller}
        onClose={() => setAction(null)}
        onDone={(kind) => {
          if (kind) {
            setAction(null);
            setDone({ kind });
          }
          reload();
        }}
      />
    </div>
  );
}

/** /admin/offres — seasonal offers: running, planned, a new one. */
export default function AdminSales() {
  const t = useT();
  return (
    <AdminShell
      title={rich(t('Offres de <accent>saison</accent>'), {
        accent: (chunks) => <span className="heading-accent">{chunks}</span>,
      })}
      current="offres"
      returnTo="/admin/offres"
    >
      {({ status, controller }) => (
        <Sales enabled={status === 'admin'} controller={controller} />
      )}
    </AdminShell>
  );
}
