'use client';

import AbonnementBlock from '@/components/booking/AbonnementBlock';
import ServiceCard from '@/components/booking/ServiceCard';
import { abonnementsOf } from '@/content/abonnements';
import { CATEGORIES } from '@/content/services';
import { useT } from '@/i18n/client';
import { msg } from '@/i18n/translate';
import { OTHERS, POPULAR, PROMOTIONS } from '@/lib/booking/catalog';

const TITLES = {
  [PROMOTIONS]: msg('Promotions en cours'),
  [POPULAR]: msg('Massages populaires'),
  [OTHERS]: msg('Autres soins'),
};

/**
 * Regular price of one session of prestation `key` at a duration, from
 * the API catalogue (for the savings of its packages); null when absent.
 */
const singlePriceIn = (items, key) => (minutes) =>
  items
    .find((prestation) => prestation.key === key)
    ?.variants.find((service) => service.durationMinutes === minutes)
    ?.priceCents ?? null;

const categoryOf = (key) =>
  CATEGORIES.find((category) => category.key === key) ?? null;

/**
 * Catalogue sections of /reserver (`catalogSections`): a serif title with
 * the number of prestations, the category's intro if any, then the rows.
 * In « Promotions en cours » and « Massages populaires » each row names
 * its category. A category ends with its packages (content/abonnements.js),
 * closed by default. Section heads
 * and rows carry `data-flip-id` for the glide of CatalogBrowser.
 */
export default function CatalogSections({ sections }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-10 md:gap-12">
      {sections.map((section) => {
        const category = categoryOf(section.key);
        const title = category?.label ?? TITLES[section.key];
        return (
          <section key={section.key} aria-labelledby={`sec-${section.key}`}>
            <div data-flip-id={`sec:${section.key}`}>
              <div className="border-secondary-200 flex items-baseline gap-2.5 border-b pb-3">
                <h2
                  id={`sec-${section.key}`}
                  className="font-faustina text-2xl leading-[1.2] font-normal text-gray-900 md:text-[1.75rem]"
                >
                  {t(title)}
                </h2>
                <span className="font-montserrat text-xs text-gray-800">
                  ({section.items.length})
                </span>
              </div>
              {category?.intro ? (
                <p className="font-montserrat text-body-sm mt-3 max-w-[760px] text-gray-800">
                  {t(category.intro)}
                </p>
              ) : null}
            </div>
            <ul className="flex flex-col">
              {section.items.map((prestation) => (
                <li
                  key={prestation.key}
                  data-flip-id={prestation.key}
                  // The row whose packages popover is open stays above the
                  // rows below it (they may be layers while they glide).
                  className="relative has-[[aria-expanded=true]]:z-40"
                >
                  <ServiceCard
                    prestation={prestation}
                    categoryLabel={
                      [PROMOTIONS, POPULAR].includes(section.key) &&
                      categoryOf(prestation.category)
                        ? t(categoryOf(prestation.category).label)
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
            {category
              ? abonnementsOf(section.key).map((abonnement) => (
                  <div
                    key={abonnement.key}
                    data-flip-id={`abo:${abonnement.key}`}
                    className="pt-6 pb-2 md:pt-7 md:pb-4"
                  >
                    <AbonnementBlock
                      abonnement={abonnement}
                      singlePrice={singlePriceIn(
                        section.items,
                        abonnement.compareWith
                      )}
                    />
                  </div>
                ))
              : null}
          </section>
        );
      })}
    </div>
  );
}
