'use client';

import { hasActiveSale, saleAt } from '@/lib/booking/catalog';
import { useFormat, useT } from '@/i18n/client';
import { saleLastDay } from '@/lib/format';

/**
 * Price of a service: now, or for a visit starting at `at` (a chosen
 * slot: the seasonal offer of that day, if any). During an offer the
 * regular price is struck through; `showSaleEnd` adds its last day.
 */
export default function PriceTag({ service, at, showSaleEnd = false }) {
  const t = useT();
  const { formatLocalDate, formatPrice } = useFormat();
  const sale = at
    ? saleAt(service, at)
    : hasActiveSale(service)
      ? {
          salePriceCents: service.effectivePriceCents,
          endsAt: service.saleEndsAt,
        }
      : null;

  if (!sale) {
    return (
      <span>
        {formatPrice(
          at ? service.priceCents : service.effectivePriceCents,
          service.currency
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="text-third-900 font-semibold">
        {formatPrice(sale.salePriceCents, service.currency)}
      </span>
      <s className="text-gray-800">
        <span className="sr-only">{t('au lieu de ')} </span>
        {formatPrice(service.priceCents, service.currency)}
      </s>
      {showSaleEnd && sale.endsAt ? (
        <span className="text-body-sm text-gray-800">
          {t('offre valable jusqu’au {date}', {
            date: formatLocalDate(saleLastDay(sale.endsAt), {
              weekday: undefined,
            }),
          })}
        </span>
      ) : null}
    </span>
  );
}
