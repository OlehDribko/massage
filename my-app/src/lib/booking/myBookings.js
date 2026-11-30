/*
 * « Мої записи » (designer mock-up 949:2914): the client's bookings
 * (GET /api/bookings) split into the nearest one, the next ones and the
 * history, plus small helpers of the cards. Pure — tested with
 * `node --test`.
 */

export const HISTORY_FILTERS = ['all', 'past', 'cancelled'];
export const HISTORY_PAGE = 5;

const byStart = (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt);

/**
 * `upcoming`: confirmed and not ended (upcoming or in progress), earliest
 * first — the first is « Найближчий запис », the others « Наступні ».
 * `history`: finished or cancelled, latest first.
 */
export function splitBookings(bookings = []) {
  const upcoming = [];
  const history = [];
  for (const booking of bookings) {
    if (booking.status === 'confirmed' && booking.phase !== 'finished') {
      upcoming.push(booking);
    } else {
      history.push(booking);
    }
  }
  upcoming.sort(byStart);
  history.sort((a, b) => byStart(b, a));
  return { upcoming, history };
}

/** « Усі / Минулі / Скасовані ». */
export function filterHistory(history, filter = 'all') {
  if (filter === 'past') {
    return history.filter((booking) => booking.status !== 'cancelled');
  }
  if (filter === 'cancelled') {
    return history.filter((booking) => booking.status === 'cancelled');
  }
  return history;
}

/** Last change of the booking for the line under its card. */
export function lastEvent(booking) {
  const history = booking.history ?? [];
  const last = history[history.length - 1];
  return last ?? { type: 'created', at: booking.createdAt };
}

/**
 * Last moment for an online move (inclusive: possible while now <= it), or
 * null. Only the API knows it: the limit is 2 working hours of the
 * masseuse's schedule before the start (nights and days off do not count),
 * the same rule as a new booking (docs/booking.md, « Правила часу »).
 */
export function rescheduleUntil(booking) {
  if (booking.status !== 'confirmed') return null;
  return booking.deadlines?.rescheduleUntil ?? null;
}

const IOS = /iPad|iPhone|iPod/;

/**
 * « Маршрут » / « Карта »: directions to the studio in the visitor's maps
 * app — Apple Maps on iPhone / iPad (also iPadOS that says « Macintosh »
 * but has touch), Google Maps elsewhere (its app on Android when present).
 */
export function mapsUrl(addressText, { userAgent = '', touchPoints = 0 } = {}) {
  const ios =
    IOS.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (ios) {
    return `https://maps.apple.com/?${new URLSearchParams({ daddr: addressText })}`;
  }
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: addressText })}`;
}
