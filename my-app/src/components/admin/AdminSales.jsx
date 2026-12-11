'use client';

import { useId, useRef, useState } from 'react';

import AdminShell, { AdminError } from '@/components/admin/AdminShell';
import PillField from '@/components/admin/PillField';
import { useAccountData } from '@/components/auth/useAccountData';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DateField from '@/components/ui/DateField';
import Notice from '@/components/ui/Notice';
import StickyActions from '@/components/admin/StickyActions';
import { focusFirstError } from '@/lib/admin/focusFirstError';
import PillButton from '@/components/ui/PillButton';
import StatusBadge from '@/components/ui/StatusBadge';
import SuccessDialog from '@/components/ui/SuccessDialog';
import { CATEGORIES, SERVICE_GROUPS } from '@/content/services';
import { useFormat, useServiceName, useT } from '@/i18n/client';
import { rich } from '@/i18n/rich';
import { msg } from '@/i18n/translate';
import { createBlockIntent } from '@/lib/admin/blocks';
import {
  ADMIN_SERVICES_PATH,
  DEFAULT_PERCENT,
  SALES_PATH,
  SALE_END_ROUTE,
  SALE_ROUTE,
  SALE_STATUSES,
  applyPercent,
  blockingSale,
  centsToInput,
  createSalesBody,
  eurosToCents,
  currentSales,
  finishedSales,
  hasErrors,
  newSaleForm,
  saleEndPath,
  saleErrorMessage,
  overlapConflicts,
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

/** Card of the site (account appointment cards): cream, soft border. */
const CARD =
  'border-secondary-200 bg-secondary-100 flex flex-col gap-5 rounded-[20px] border px-5 py-6 sm:rounded-3xl sm:px-8 sm:py-7';
const HEADING = 'font-faustina text-third-900 text-[1.75rem] leading-tight';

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

const FILTERS = [
  { key: 'active', label: msg('Actives') },
  { key: 'scheduled', label: msg('Programmées') },
  { key: 'finished', label: msg('Terminées') },
];
const PAGE = 5;
const SECTION_LABEL =
  'font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase';
const LIST_BOX =
  'flex w-full flex-col divide-y divide-black/7 overflow-hidden rounded-[20px] border border-black/7 bg-white sm:rounded-3xl';

/**
 * One offer as a row of the client's appointment list: service and
 * period, with a chevron; opened, the prices, the status and the action
 * (cancel a running offer, delete a planned one).
 */
function SaleRow({ row, open, onToggle, onAction }) {
  const t = useT();
  const { formatLocalDate, formatPrice } = useFormat();
  const label = useServiceLabel();
  const panelId = useId();
  const { sale, service } = row;
  const status = SALE_STATUSES[sale.status] ?? SALE_STATUSES.finished;
  const period = t('Du {start} au {end} inclus', {
    start: formatLocalDate(sale.startsOn, { year: true }),
    end: formatLocalDate(sale.endsOn, { year: true }),
  });

  return (
    <div className="font-montserrat">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="hover:bg-secondary-50 focus-visible:outline-third-200 flex w-full items-center gap-4 px-4 py-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6 sm:py-5"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-base leading-normal font-semibold text-gray-900 sm:text-[1.0625rem]">
            {label(service)}
          </span>
          <span className="text-body-sm tracking-[0.01em] text-gray-800">
            {formatPrice(sale.salePriceCents)} · {period}
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
          className={`size-5 shrink-0 text-gray-900 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <div
          id={panelId}
          className="flex flex-col gap-4 px-4 pb-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div className="flex flex-col gap-2">
            <p className="text-body">
              <Prices
                regularCents={service.priceCents}
                saleCents={sale.salePriceCents}
              />
            </p>
            <StatusBadge tone={status.tone}>{t(status.label)}</StatusBadge>
          </div>
          {sale.status === 'active' ? (
            <PillButton
              variant="outline"
              tone="dark"
              size="sm"
              onClick={() => onAction({ kind: 'end', row })}
              className="max-sm:w-full"
            >
              {t('Annuler l’offre')}
            </PillButton>
          ) : sale.status === 'scheduled' ? (
            <PillButton
              variant="outline"
              tone="dark"
              size="sm"
              onClick={() => onAction({ kind: 'delete', row })}
              className="max-sm:w-full"
            >
              {t('Supprimer')}
            </PillButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * « Offres » below the form, like the client's appointment history: a
 * segmented filter (running / planned / finished), rows that open, five
 * at a time with « Afficher plus ».
 */
function SalesList({ services, onAction }) {
  const t = useT();
  const groups = {
    active: currentSales(services).filter(
      (row) => row.sale.status === 'active'
    ),
    scheduled: currentSales(services).filter(
      (row) => row.sale.status === 'scheduled'
    ),
    finished: finishedSales(services, Infinity),
  };
  const [filter, setFilter] = useState(() =>
    groups.active.length
      ? 'active'
      : groups.scheduled.length
        ? 'scheduled'
        : 'active'
  );
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(() => new Set());
  const rows = groups[filter];
  const visible = rows.slice(0, shown);
  const toggle = (id) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section aria-labelledby="offres-liste" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="offres-liste" className={SECTION_LABEL}>
          {t('Offres')}
        </h2>
        <div
          role="group"
          aria-label={t('Filtrer les offres')}
          className="font-montserrat flex gap-1 self-start rounded-full border border-black/7 bg-white p-1"
        >
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setShown(PAGE);
              }}
              className={`text-body-sm focus-visible:outline-third-200 h-9 rounded-full px-4 tracking-[0.01em] whitespace-nowrap focus-visible:outline-2 ${
                filter === key
                  ? 'bg-secondary-900 text-white'
                  : 'hover:text-third-200 text-gray-900'
              }`}
            >
              {t(label)} ({groups[key].length})
            </button>
          ))}
        </div>
      </div>
      {visible.length ? (
        <ul className={LIST_BOX}>
          {visible.map((row) => (
            <li key={row.sale.id}>
              <SaleRow
                row={row}
                open={open.has(row.sale.id)}
                onToggle={() => toggle(row.sale.id)}
                onAction={onAction}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-montserrat text-body-sm text-gray-800">
          {filter === 'active'
            ? t('Aucune offre en cours.')
            : filter === 'scheduled'
              ? t('Aucune offre programmée.')
              : t('Aucune offre terminée.')}
        </p>
      )}
      {rows.length > PAGE ? (
        <div className="flex flex-col items-start gap-2 pl-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-montserrat text-xs tracking-[0.01em] text-gray-800">
            {t('{shown} sur {total} offres affichées.', {
              shown: visible.length,
              total: rows.length,
            })}
          </p>
          {visible.length < rows.length ? (
            <PillButton
              variant="outline"
              tone="dark"
              size="sm"
              onClick={() => setShown((value) => value + PAGE)}
            >
              {t('Afficher plus')}
            </PillButton>
          ) : null}
        </div>
      ) : null}
    </section>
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

/**
 * One duration of an opened prestation as a small card (like a duration
 * of the client's service page): tick + duration, the regular price, the
 * offer price field. A duration that already has an offer on these dates
 * is locked; the reason is at the bottom of the card.
 */
function DurationCard({ service, form, errors, onRow }) {
  const t = useT();
  const { formatDuration, formatLocalDate, formatPrice } = useFormat();
  const checkId = useId();
  const priceId = useId();
  const blocking = blockingSale(service, form.startsOn, form.endsOn);
  const row = form.rows[service.id] ?? { on: false, price: '' };
  const error = errors.rows?.[service.id];
  const selected = Boolean(row.on) && !blocking;

  return (
    <li
      className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 transition-colors motion-reduce:transition-none sm:p-5 ${
        selected ? 'border-third-200' : 'border-black/7'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={checkId}
          className={`flex min-w-0 items-center gap-3 ${blocking ? 'text-gray-800' : 'text-gray-900'}`}
        >
          <input
            id={checkId}
            type="checkbox"
            checked={selected}
            disabled={Boolean(blocking)}
            onChange={(event) =>
              onRow(service.id, { ...row, on: event.target.checked })
            }
            className="accent-third-900 size-5 shrink-0 disabled:opacity-40"
          />
          <span className="text-base font-semibold">
            {formatDuration(service.durationMinutes)}
          </span>
        </label>
        <span className="text-body-sm whitespace-nowrap text-gray-800">
          {t('prix habituel {price}', {
            price: formatPrice(service.priceCents),
          })}
        </span>
      </div>
      <PillField
        id={priceId}
        label={t('Prix de l’offre')}
        unit="€"
        inputMode="decimal"
        autoComplete="off"
        placeholder={blocking ? '—' : '0.00'}
        disabled={Boolean(blocking)}
        value={row.price}
        error={error}
        onChange={(event) =>
          onRow(service.id, {
            on: event.target.value.trim() !== '',
            price: event.target.value,
          })
        }
        onBlur={() => {
          const cents = eurosToCents(row.price);
          if (cents !== null) {
            onRow(service.id, { ...row, price: centsToInput(cents) });
          }
        }}
      />
      {blocking ? (
        <p className="text-body-sm border-t border-black/7 pt-3 text-gray-800">
          {t('Offre déjà prévue du {start} au {end} : annulez-la d’abord.', {
            start: formatLocalDate(blocking.startsOn),
            end: formatLocalDate(blocking.endsOn),
          })}
        </p>
      ) : null}
    </li>
  );
}

function Chevron({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
      className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/**
 * A prestation as a row of the client catalogue (/reserver): name and
 * durations on the left; on the right « dès » the lowest price and the
 * « Prix par durée » button that opens its durations. Closed by default:
 * the category discount is the usual way; a row is opened only to set a
 * price per duration. Closed, it says which durations are in the offer.
 */
function PrestationRow({ prestation, form, errors, open, onToggle, onRow }) {
  const t = useT();
  const serviceName = useServiceName();
  const { formatDuration, formatPrice } = useFormat();
  const panelId = useId();
  const { variants } = prestation;
  const name = serviceName({ key: prestation.key, name: prestation.name });
  const free = variants.filter(
    (service) => !blockingSale(service, form.startsOn, form.endsOn)
  );
  const chosen = free.filter((service) => form.rows[service.id]?.on);
  const busy = variants.length - free.length;
  const failed = variants.some((service) => errors.rows?.[service.id]);
  const lowest = Math.min(...variants.map((service) => service.priceCents));

  const offerText = (service) => {
    const cents = eurosToCents(form.rows[service.id]?.price);
    return `${formatDuration(service.durationMinutes)} — ${
      cents === null ? '…' : formatPrice(cents)
    }`;
  };

  return (
    <article className="font-montserrat border-b border-black/7">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8 md:py-6">
        <div className="min-w-0">
          <h4 className="text-base leading-[1.4] font-semibold tracking-[0.01em] text-gray-900 md:text-[1.125rem]">
            {name}
          </h4>
          <p className="text-body-sm mt-1 text-gray-800">
            {variants
              .map((service) => formatDuration(service.durationMinutes))
              .join(' · ')}
          </p>
          {chosen.length ? (
            <p className="text-third-200 mt-1.5 text-xs font-semibold">
              {t('Offre : {list}', {
                list: chosen.map(offerText).join(', '),
              })}
            </p>
          ) : null}
          {busy ? (
            <p className="mt-1.5 text-xs text-gray-800">
              {t(
                '{n} durée a déjà une offre sur ces dates.|{n} durées ont déjà une offre sur ces dates.',
                { n: busy }
              )}
            </p>
          ) : null}
          {failed && !open ? (
            <p role="alert" className="text-error mt-1.5 text-xs font-semibold">
              {t('Vérifiez les prix de cette prestation.')}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-4 md:flex-col md:items-end md:gap-3 lg:flex-row lg:items-center lg:gap-6">
          <p className="text-[1.125rem] font-medium whitespace-nowrap text-gray-900">
            {t('dès {price}', { price: formatPrice(lowest) })}
          </p>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={onToggle}
            className="rounded-pill hover:border-third-200 hover:text-third-200 focus-visible:outline-primary-300 inline-flex h-11 min-w-[120px] shrink-0 items-center justify-center gap-2 border border-gray-900 px-6 text-[0.875rem] font-medium tracking-[0.05em] text-gray-900 uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            {t('Prix par durée')}
            <Chevron open={open} />
            <span className="sr-only"> — {name}</span>
          </button>
        </div>
      </div>

      {open ? (
        <div
          id={panelId}
          className="border-secondary-200 bg-secondary-100 mb-5 rounded-[20px] border p-3 sm:rounded-3xl sm:p-4"
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {variants.map((service) => (
              <DurationCard
                key={service.id}
                service={service}
                form={form}
                errors={errors}
                onRow={onRow}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

/**
 * A category like a section of the client catalogue: serif title with
 * the number of prestations, its own « Remise sur toute la catégorie »,
 * then the prestations as rows.
 */
function CategoryBlock({
  section,
  title,
  form,
  errors,
  opened,
  onToggle,
  onRow,
  onPercent,
}) {
  const t = useT();
  const percentId = useId();
  const services = section.items.flatMap((prestation) => prestation.variants);
  const value = form.percents[section.key] ?? String(DEFAULT_PERCENT);
  const percent = Number(value.replace(',', '.'));
  const valid =
    value.trim() !== '' &&
    Number.isFinite(percent) &&
    percent > 0 &&
    percent < 100;

  return (
    <section aria-label={title} className="font-montserrat">
      <div className="border-secondary-200 flex flex-col gap-4 border-b pb-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-baseline gap-2.5">
          <h3 className="font-faustina text-2xl leading-[1.2] font-normal text-gray-900 md:text-[1.75rem]">
            {title}
          </h3>
          <span className="text-xs text-gray-800">
            ({section.items.length})
          </span>
        </div>
        <div className="flex items-end gap-4">
          <PillField
            id={percentId}
            label={t('Remise sur la catégorie')}
            unit="%"
            center
            inputMode="numeric"
            autoComplete="off"
            value={value}
            error={
              value.trim() !== '' && !valid ? t('Entre 1 et 99 %.') : undefined
            }
            onChange={(event) => onPercent(null, event.target.value)}
            className="w-40"
          />
          <PillButton
            variant="outline"
            tone="dark"
            size="sm"
            disabled={!valid}
            onClick={() => onPercent(services, value)}
            className="shrink-0 disabled:opacity-40"
          >
            {t('Appliquer')}
          </PillButton>
        </div>
      </div>
      <ul className="flex flex-col">
        {section.items.map((prestation) => (
          <li key={prestation.key}>
            <PrestationRow
              prestation={prestation}
              form={form}
              errors={errors}
              open={opened.has(prestation.key)}
              onToggle={() => onToggle(prestation.key)}
              onRow={onRow}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewSaleForm({ services, controller, onCreated }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const label = useServiceLabel();
  const [today] = useState(() => studioToday());
  const [form, setForm] = useState(() => newSaleForm(today));
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState(null); // { error, items }
  const [pending, setPending] = useState(false);
  const [intent] = useState(() => createBlockIntent());
  const busy = useRef(false);
  const formRef = useRef(null);
  const ids = { startsOn: useId(), endsOn: useId() };
  const sections = catalogSections(
    buildCatalog(services, SERVICE_GROUPS),
    CATEGORIES
  );
  // Prestations opened for a price per duration (closed by default).
  const [opened, setOpened] = useState(() => new Set());
  // Rows with an error are opened, so the faulty price is in sight.
  const openWith = (rows) => {
    const ids = Object.keys(rows ?? {});
    if (!ids.length) return;
    setOpened((current) => {
      const next = new Set(current);
      for (const section of sections) {
        for (const prestation of section.items) {
          if (prestation.variants.some((service) => ids.includes(service.id)))
            next.add(prestation.key);
        }
      }
      return next;
    });
  };
  const toggle = (key) =>
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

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
  // (null, text): the % field of a category; (services, text): apply it.
  const percentOf = (key) => (list, value) => {
    const next = { ...form, percents: { ...form.percents, [key]: value } };
    change(list ? applyPercent(next, list, value) : next);
  };

  const submit = async (event) => {
    event.preventDefault();
    setTouched(true);
    const found = validateSaleForm(form, services, today, t);
    openWith(found.rows);
    if (hasErrors(found)) {
      focusFirstError(formRef);
      return;
    }
    if (busy.current) return;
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
      onCreated({
        n: answer.sales.length,
        startsOn: body.startsOn,
        endsOn: body.endsOn,
      });
    } catch (error) {
      intent.settle(error);
      setFailure({ error, items: body.items });
      openWith(saleErrorsFrom(error, body.items, t).rows);
      focusFirstError(formRef);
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
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <h2 className={HEADING}>{t('Nouvelle offre de saison')}</h2>
        <p className="font-montserrat text-body max-w-3xl text-gray-800">
          {t(
            'Choisissez les dates, puis les prestations et leur prix. Sur le site, les clients voient « Offre de saison » et le prix habituel barré. Le prix est fixé au moment de la réservation : les rendez-vous déjà pris gardent leur prix.'
          )}
        </p>
      </div>

      <div className={CARD}>
        <p className="font-montserrat text-body font-medium text-gray-900">
          {t('1. Période de l’offre')}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['startsOn', t('Du'), today],
            ['endsOn', t('Au (inclus)'), form.startsOn || today],
          ].map(([field, label, min]) => (
            <div key={field} className="flex flex-col gap-1.5">
              <DateField
                wide
                buttonId={ids[field]}
                label={label}
                value={form[field]}
                today={today}
                min={min}
                invalid={Boolean(errors[field])}
                onChange={setField(field)}
              />
              {errors[field] ? (
                <p
                  role="alert"
                  className="font-montserrat text-body-sm text-error text-center"
                >
                  {errors[field]}
                </p>
              ) : null}
            </div>
          ))}
        </div>
        <p className="font-montserrat text-center text-xs text-gray-800">
          {t(
            'Dates du cabinet (heure de Paris), du premier jour 00:00 au dernier jour 24:00.'
          )}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="font-montserrat text-body font-medium text-gray-900">
          {t('2. Prestations et prix')}
        </p>
        <p className="font-montserrat text-body-sm max-w-3xl text-gray-800">
          {t(
            'Appliquez une remise à toute la catégorie (prix arrondi à l’euro), ou ouvrez « Prix par durée » pour fixer le prix d’une durée précise.'
          )}
        </p>
      </div>

      <div className="flex flex-col gap-10 md:gap-12">
        {sections.map((section) => (
          <CategoryBlock
            key={section.key}
            section={section}
            title={titleOf(section.key)}
            form={form}
            errors={errors}
            opened={opened}
            onToggle={toggle}
            onRow={setRow}
            onPercent={percentOf(section.key)}
          />
        ))}
      </div>

      <StickyActions
        active={chosen.length > 0}
        className={`${CARD} sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex flex-col gap-3">
          <p className="font-montserrat text-body text-gray-900" role="status">
            {t('{n} prestation sélectionnée|{n} prestations sélectionnées', {
              n: chosen.length,
            })}
          </p>
          {errors.form ? (
            <div role="alert">
              <Notice tone="error">{errors.form}</Notice>
            </div>
          ) : null}
          {failure ? (
            <Notice tone="error">
              {saleErrorMessage(failure.error, t)}
              {overlapConflicts(failure.error).length ? (
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
                  {overlapConflicts(failure.error).map((conflict) => {
                    const service = services.find(
                      (item) => item.id === conflict.serviceId
                    );
                    return (
                      <li key={conflict.serviceId ?? conflict.serviceName}>
                        {t('{service} : offre du {start} au {end}', {
                          service: service
                            ? label(service)
                            : conflict.serviceName,
                          start: conflict.startsOn
                            ? formatLocalDate(conflict.startsOn, {
                                weekday: undefined,
                              })
                            : '…',
                          end: conflict.endsOn
                            ? formatLocalDate(conflict.endsOn, {
                                weekday: undefined,
                              })
                            : '…',
                        })}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </Notice>
          ) : null}
        </div>
        <PillButton
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="shrink-0 disabled:opacity-60 max-sm:w-full"
        >
          {pending
            ? t('Un instant…')
            : failure && isRetryable(failure.error)
              ? t('Réessayer')
              : t('Lancer l’offre')}
        </PillButton>
      </StickyActions>
    </form>
  );
}

/* --- Page ------------------------------------------------------------------- */

function Sales({ enabled, controller }) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const { status, data, error, reload } = useAccountData(
    enabled ? ADMIN_SERVICES_PATH : null,
    { enabled, validate: checkServices }
  );
  const [action, setAction] = useState(null);
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);
  // A new key after a change: the list opens again on its default filter.
  const [listKey, setListKey] = useState(0);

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

  return (
    <div className="flex flex-col gap-12">
      <NewSaleForm
        key={`form-${formKey}`}
        services={services}
        controller={controller}
        onCreated={(created) => {
          setDone({ kind: 'created', ...created });
          setFormKey((value) => value + 1);
          setListKey((value) => value + 1);
          reload();
        }}
      />

      <SalesList
        key={`list-${listKey}`}
        services={services}
        onAction={setAction}
      />

      <SuccessDialog
        open={Boolean(done)}
        title={
          done?.kind === 'created'
            ? t('Nouvelle offre ajoutée')
            : done?.kind === 'ended'
              ? t('Offre annulée')
              : t('Offre supprimée')
        }
        closeLabel={t('Parfait')}
        onClose={() => setDone(null)}
      >
        {done?.kind === 'created' ? (
          <p>
            {t(
              'L’offre de saison est enregistrée pour {n} prestation, du {start} au {end}.|L’offre de saison est enregistrée pour {n} prestations, du {start} au {end}.',
              {
                n: done.n,
                start: formatLocalDate(done.startsOn, { weekday: undefined }),
                end: formatLocalDate(done.endsOn, { weekday: undefined }),
              }
            )}
          </p>
        ) : done?.kind === 'ended' ? (
          <p>
            {t(
              'Les nouvelles réservations sont au prix habituel. Les rendez-vous déjà pris gardent leur prix.'
            )}
          </p>
        ) : done ? (
          <p>{t('L’offre programmée a été retirée.')}</p>
        ) : null}
      </SuccessDialog>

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
