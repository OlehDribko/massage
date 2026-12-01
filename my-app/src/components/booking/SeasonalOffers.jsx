'use client';

import { useState } from 'react';

import { StarIcon } from '@/components/booking/ServiceCard';
import { useFormat, useT } from '@/i18n/client';
import { salesAhead } from '@/lib/booking/catalog';
import { localDateOf, saleLastDay } from '@/lib/format';

/**
 * « Offre de saison » of the service, running or coming, above the time
 * picker: the client sees on which days the lower price applies before
 * choosing. Nothing when the service has none.
 */
export default function SeasonalOffers({ service }) {
  const t = useT();
  const { formatLocalDate, formatPrice } = useFormat();
  // Read once: the list must not change while the page is open.
  const [now] = useState(() => Date.now());
  const sales = salesAhead(service, now);
  if (!sales.length) return null;

  const day = (localDate) => formatLocalDate(localDate, { weekday: undefined });
  return (
    <div className="rounded-card border-primary-200/50 bg-primary-200/10 font-montserrat text-body-sm flex flex-col gap-1.5 border px-4 py-3 text-gray-900">
      <p className="text-third-900 flex items-center gap-1.5 font-semibold">
        <StarIcon className="text-primary-300 size-4" />
        {t('Offre de saison')}
      </p>
      <ul className="flex flex-col gap-1">
        {sales.map((sale) => {
          const values = {
            start: sale.startsAt ? day(localDateOf(sale.startsAt)) : '',
            end: day(saleLastDay(sale.endsAt)),
            price: formatPrice(sale.salePriceCents, service.currency),
            regular: formatPrice(service.priceCents, service.currency),
          };
          return (
            <li key={`${sale.startsAt}-${sale.endsAt}`}>
              {sale.startsAt && Date.parse(sale.startsAt) > now
                ? t(
                    'Du {start} au {end} : {price} au lieu de {regular}.',
                    values
                  )
                : t('Jusqu’au {end} : {price} au lieu de {regular}.', values)}
            </li>
          );
        })}
      </ul>
      <p className="text-gray-800">
        {t('Le prix affiché est celui du jour choisi.')}
      </p>
    </div>
  );
}
