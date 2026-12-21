'use client';

import { useId, useState } from 'react';

import MaskIcon from '@/components/ui/MaskIcon';
import { BUSINESS } from '@/config/site';
import {
  abonnementGroups,
  abonnementSummary,
  sessionColumns,
} from '@/content/abonnements';
import { useFormat, useT } from '@/i18n/client';

/** Terracotta saving badge (« −15 % »). */
function Saving({ percent }) {
  if (!percent) return null;
  return (
    <span className="bg-secondary-100 text-third-200 inline-flex items-center rounded-md px-1.5 py-0.5 text-[0.6875rem] leading-none font-bold whitespace-nowrap">
      −{percent} %
    </span>
  );
}

/** « 72 € / séance » + saving badge. */
function PerSession({ option }) {
  const t = useT();
  const { formatPrice } = useFormat();
  return (
    <span className="flex items-center gap-2">
      <span className="text-xs tracking-[0.01em] whitespace-nowrap text-gray-800">
        {t('{price} / séance', { price: formatPrice(option.perSessionCents) })}
      </span>
      <Saving percent={option.percent} />
    </span>
  );
}

/** Price of an option, 16 px semibold. */
function Total({ cents }) {
  const { formatPrice } = useFormat();
  return (
    <span className="text-secondary-900 text-base font-semibold tracking-[0.01em] whitespace-nowrap">
      {formatPrice(cents)}
    </span>
  );
}

/**
 * Phone / tablet card of a group (Figma mobile « Card · 1 h »): its title,
 * then one line per option — sessions with per séance + saving on the
 * left, the price on the right.
 */
function GroupCard({ title, group }) {
  const t = useT();
  return (
    <div className="rounded-xl bg-white px-3.5 pt-3 pb-1.5 sm:px-[18px] sm:pt-3.5 sm:pb-2">
      <p className="text-secondary-900 pb-1 text-sm font-semibold tracking-[0.01em]">
        {title}
      </p>
      <ul>
        {group.options.map((option) => (
          <li
            key={option.sessions}
            className="flex items-center justify-between gap-3 py-2"
          >
            <span className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-sm tracking-[0.01em] text-gray-900 sm:w-24">
                {t('{n} séances', { n: option.sessions })}
              </span>
              <PerSession option={option} />
            </span>
            <Total cents={option.priceCents} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Desktop / tablet table of a 'duree' package (Figma « Expanded · Durée »
 * Matrix): durations in rows, numbers of sessions in columns.
 */
function DurationTable({ groups }) {
  const t = useT();
  const { formatDuration } = useFormat();
  const columns = sessionColumns(groups);
  return (
    <div className="rounded-xl bg-white px-[18px] py-1.5">
      <table className="w-full table-fixed">
        <thead>
          <tr className="text-[0.6875rem] font-semibold tracking-[0.06em] text-gray-200 uppercase">
            <th scope="col" className="w-[90px] pt-1.5 pb-0.5 text-left">
              {t('Durée')}
            </th>
            {columns.map((sessions) => (
              <th
                key={sessions}
                scope="col"
                className="pt-1.5 pb-0.5 pl-3 text-left"
              >
                {t('{n} séances', { n: sessions })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.minutes}>
              <th
                scope="row"
                className="text-secondary-900 py-[7px] text-left text-sm font-semibold tracking-[0.01em]"
              >
                {formatDuration(group.minutes)}
              </th>
              {columns.map((sessions) => {
                const option = group.options.find(
                  (item) => item.sessions === sessions
                );
                return (
                  <td key={sessions} className="py-[7px] pl-3 align-middle">
                    {option ? (
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <Total cents={option.priceCents} />
                        <PerSession option={option} />
                      </span>
                    ) : (
                      <span className="text-gray-800">—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A package of the catalogue (Figma « Catalog / Abonnement » 1029:1901),
 * shown at the bottom of its category; information only, bought by phone.
 * Closed: title, « dès X € / séance · jusqu’à −Y % » and « Voir les
 * tarifs ». Open: the prices — 'duree': a table from 768 px, one card per
 * duration below; 'cures': one card per kind, side by side from 768 px —
 * then the practitioner's phone. `singlePrice(minutes)`: the regular price
 * of one session (API), for the savings.
 */
export default function AbonnementBlock({ abonnement, singlePrice }) {
  const t = useT();
  const { formatDuration, formatPrice } = useFormat();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const groups = abonnementGroups(abonnement, singlePrice);
  const summary = abonnementSummary(groups);
  const title = t(abonnement.title);

  return (
    <div className="font-montserrat bg-secondary-100 rounded-2xl">
      <div className="flex flex-col gap-0.5 px-3.5 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-y-2 md:px-[22px] md:py-[18px]">
        <div className="flex flex-col gap-1 md:flex-1 md:flex-row md:flex-wrap md:items-baseline md:gap-x-3">
          <h3 className="text-secondary-900 text-base font-semibold tracking-[0.01em]">
            {title}
          </h3>
          <p className="text-sm tracking-[0.01em] text-gray-800">
            {t('dès')}{' '}
            <span className="text-third-200 font-bold">
              {formatPrice(summary.minPerSessionCents)}
            </span>{' '}
            {summary.maxPercent
              ? t('/ séance · jusqu’à −{percent} %', {
                  percent: summary.maxPercent,
                })
              : t('/ séance')}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="text-secondary-900 hover:text-third-200 focus-visible:outline-third-200 flex h-10 items-center gap-1.5 self-start text-xs font-semibold tracking-[0.01em] underline underline-offset-2 focus-visible:outline-2 md:self-auto"
        >
          {open ? t('Masquer les tarifs') : t('Voir les tarifs')}
          <span className="sr-only"> — {title}</span>
          <MaskIcon
            src="/icons/chevron-down.svg"
            className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open ? (
        <div
          id={panelId}
          className="flex flex-col gap-3 px-3.5 pb-4 md:px-[22px] md:pt-1 md:pb-5"
        >
          {abonnement.layout === 'duree' ? (
            <>
              <div className="hidden md:block">
                <DurationTable groups={groups} />
              </div>
              <div className="flex flex-col gap-2 md:hidden">
                {groups.map((group) => (
                  <GroupCard
                    key={group.minutes}
                    title={formatDuration(group.minutes)}
                    group={group}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="grid items-start gap-2 md:grid-cols-2 md:gap-3">
              {groups.map((group) => (
                <GroupCard
                  key={group.label}
                  title={t(group.label)}
                  group={group}
                />
              ))}
            </div>
          )}
          <p className="flex items-start gap-2 text-sm tracking-[0.01em] text-gray-900 md:items-center">
            <MaskIcon
              src="/icons/phone.svg"
              className="text-third-200 mt-0.5 size-4 md:mt-0"
            />
            <span>
              {t(
                'Pour acheter un abonnement, écrivez ou appelez la praticienne :'
              )}{' '}
              <a
                href={`tel:${BUSINESS.phone.e164}`}
                className="text-secondary-900 hover:text-third-200 font-bold whitespace-nowrap underline underline-offset-2"
              >
                {BUSINESS.phone.display}
              </a>{' '}
              ·{' '}
              <a
                href={`mailto:${BUSINESS.email}`}
                className="text-secondary-900 hover:text-third-200 font-bold break-all underline underline-offset-2"
              >
                {BUSINESS.email}
              </a>
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
