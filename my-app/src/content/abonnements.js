/*
 * Session packages (« abonnements », « cures ») shown as INFORMATION at the
 * bottom of their category in the booking catalogue (Figma « Catalog /
 * Abonnement » 1029:1901). They cannot be booked online: the booking API
 * has single sessions only. A package is bought by calling the
 * practitioner; each session is then booked here as a single one.
 *
 * Unlike the rest of the catalogue these prices are NOT from the API: they
 * are the studio's Planity prices (owner: « the same price as on Planity »,
 * checked 2026-12-21) and must be updated here by hand when they change.
 *
 * - `category`: the catalogue category it is shown under;
 * - `cardName`: the package's name on a gift card (« Abonnement… »,
 *   singular; the admin's « Envoyer une carte cadeau », 2026-12-18), with
 *   a group's `part` when the package has several kinds of session;
 * - `compareWith`: the prestation (content/services.js key) whose single
 *   session price, at the same duration, gives the saving;
 * - `layout`: 'duree' — a table durations × number of sessions; 'cures' —
 *   one card per kind of session;
 * - `groups`: a duration (`minutes`; `compareMinutes` when the single
 *   session to compare with has another length) or a card (`label`), with its
 *   `options` `{ sessions, priceCents }`; `compare: false` on a group with
 *   no single session to compare with.
 */
import { msg } from '../i18n/translate.js';

export const ABONNEMENTS = [
  {
    key: 'tuina',
    category: 'chinois',
    title: msg('Abonnements Massage Tuina'),
    cardName: msg('Abonnement Massage Tuina'),
    compareWith: 'tuina-huiles-chaudes',
    layout: 'duree',
    groups: [
      {
        minutes: 60,
        options: [
          { sessions: 5, priceCents: 39000 },
          { sessions: 10, priceCents: 75000 },
        ],
      },
      {
        minutes: 90,
        options: [
          { sessions: 5, priceCents: 55000 },
          { sessions: 10, priceCents: 140000 },
        ],
      },
      {
        minutes: 120,
        options: [
          { sessions: 5, priceCents: 71000 },
          { sessions: 10, priceCents: 139000 },
        ],
      },
    ],
  },
  {
    key: 'sportif',
    category: 'specifiques',
    title: msg('Abonnements Massage sportif'),
    cardName: msg('Abonnement Massage sportif'),
    compareWith: 'sportif',
    layout: 'duree',
    // Planity's « 1 h » is the API's 55 min session: compared with that one.
    // No 10 sessions of 2 h on Planity.
    groups: [
      {
        minutes: 60,
        compareMinutes: 55,
        options: [
          { sessions: 5, priceCents: 46500 },
          { sessions: 10, priceCents: 86000 },
        ],
      },
      {
        minutes: 90,
        options: [
          { sessions: 5, priceCents: 66500 },
          { sessions: 10, priceCents: 133000 },
        ],
      },
      {
        minutes: 120,
        options: [{ sessions: 5, priceCents: 86000 }],
      },
    ],
  },
  {
    key: 'endospheres',
    category: 'endospheres',
    title: msg('Cures Endosphères'),
    cardName: msg('Cure Endosphères'),
    compareWith: 'endospheres',
    layout: 'cures',
    groups: [
      {
        label: msg('½ corps · 45 min'),
        part: msg('½ corps'),
        minutes: 45,
        options: [
          { sessions: 6, priceCents: 60000 },
          { sessions: 12, priceCents: 108000 },
          { sessions: 18, priceCents: 144000 },
          { sessions: 24, priceCents: 168000 },
        ],
      },
      {
        label: msg('Corps complet · 45 min'),
        part: msg('Corps complet'),
        minutes: 45,
        compare: false,
        options: [{ sessions: 12, priceCents: 150000 }],
      },
    ],
  },
];

/**
 * Every package a gift card can be issued for, in catalogue order:
 * `{ key, abonnement, name, sessions, durationMinutes, priceCents }`.
 * `name` is the card's text in French (the e-mail's language), e.g.
 * « Cure Endosphères · ½ corps »; `key` is stable while the list does not
 * change (package · group · sessions).
 */
export const giftCardAbonnements = () =>
  ABONNEMENTS.flatMap((abonnement) =>
    abonnement.groups.flatMap((group, index) =>
      group.options.map((option) => ({
        key: `${abonnement.key}:${index}:${option.sessions}`,
        abonnement,
        name: group.part
          ? `${abonnement.cardName} · ${group.part}`
          : abonnement.cardName,
        sessions: option.sessions,
        durationMinutes: group.minutes,
        priceCents: option.priceCents,
      }))
    )
  );

/** Packages shown under a catalogue category, in order. */
export const abonnementsOf = (category) =>
  ABONNEMENTS.filter((abonnement) => abonnement.category === category);

/**
 * Groups with each option's `perSessionCents` and `percent` (saving
 * against the single session of the same duration, rounded down; null
 * when not comparable or not cheaper). `singlePrice(minutes)`: regular
 * price of one session in cents, or null. Pure — tested with `node --test`.
 */
export function abonnementGroups(abonnement, singlePrice) {
  return abonnement.groups.map((group) => {
    const single =
      group.compare === false
        ? null
        : (singlePrice(group.compareMinutes ?? group.minutes) ?? null);
    return {
      ...group,
      options: group.options.map((option) => {
        const perSessionCents = Math.round(option.priceCents / option.sessions);
        const fullCents = single ? single * option.sessions : null;
        const percent =
          fullCents && fullCents > option.priceCents
            ? Math.floor(((fullCents - option.priceCents) / fullCents) * 100)
            : null;
        return { ...option, perSessionCents, percent: percent || null };
      }),
    };
  });
}

/** `{ minPerSessionCents, maxPercent }` of computed groups (summary line). */
export function abonnementSummary(groups) {
  const options = groups.flatMap((group) => group.options);
  return {
    minPerSessionCents: Math.min(
      ...options.map((option) => option.perSessionCents)
    ),
    maxPercent: Math.max(0, ...options.map((option) => option.percent ?? 0)),
  };
}

/** Numbers of sessions used by a 'duree' table, in order (its columns). */
export const sessionColumns = (groups) => [
  ...new Set(groups.flatMap((group) => group.options.map((o) => o.sessions))),
];
