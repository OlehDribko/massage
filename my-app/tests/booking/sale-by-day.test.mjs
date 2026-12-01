import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bookingRegularPrice,
  priceAt,
  saleAt,
  salesAhead,
} from '../../src/lib/booking/catalog.js';

// Offer 10–20 December (Paris): 2026-12-09T23:00Z … 2026-12-20T23:00Z.
const december = {
  salePriceCents: 5000,
  startsAt: '2026-12-09T23:00:00.000Z',
  endsAt: '2026-12-20T23:00:00.000Z',
};
const service = {
  id: 'a',
  priceCents: 6000,
  effectivePriceCents: 6000,
  salePriceCents: null,
  saleEndsAt: null,
  sales: [december],
};

test('saleAt / priceAt: the offer covering the start of the visit', () => {
  assert.equal(priceAt(service, '2026-12-09T22:59:00.000Z'), 6000);
  assert.equal(priceAt(service, '2026-12-09T23:00:00.000Z'), 5000);
  assert.equal(priceAt(service, '2026-12-20T18:00:00.000Z'), 5000);
  assert.equal(priceAt(service, '2026-12-20T23:00:00.000Z'), 6000); // end excluded
  assert.equal(saleAt(service, 'not a date'), null);
  // An offer not lower than the regular price is ignored.
  const odd = { ...service, sales: [{ ...december, salePriceCents: 6000 }] };
  assert.equal(saleAt(odd, '2026-12-15T10:00:00.000Z'), null);
});

test('saleAt: an API without `sales` knows only the running offer', () => {
  const older = {
    priceCents: 6000,
    effectivePriceCents: 5000,
    salePriceCents: 5000,
    saleEndsAt: '2026-12-20T23:00:00.000Z',
  };
  assert.equal(priceAt(older, '2026-12-15T10:00:00.000Z'), 5000);
  assert.equal(priceAt(older, '2026-12-21T10:00:00.000Z'), 6000);
  const none = {
    ...older,
    effectivePriceCents: 6000,
    salePriceCents: null,
    saleEndsAt: null,
  };
  assert.equal(priceAt(none, '2026-12-15T10:00:00.000Z'), 6000);
});

test('salesAhead: running and coming, by start', () => {
  const later = {
    salePriceCents: 5500,
    startsAt: '2027-01-04T23:00:00.000Z',
    endsAt: '2027-01-10T23:00:00.000Z',
  };
  const list = { ...service, sales: [later, december] };
  assert.deepEqual(salesAhead(list, Date.parse('2026-12-01T00:00:00Z')), [
    december,
    later,
  ]);
  assert.deepEqual(salesAhead(list, Date.parse('2026-12-25T00:00:00Z')), [
    later,
  ]);
  assert.deepEqual(salesAhead({ priceCents: 6000, sales: [] }), []);
});

test('bookingRegularPrice: only a booking made during an offer', () => {
  assert.equal(
    bookingRegularPrice({
      priceCents: 5000,
      regularPriceCents: 6000,
      salePriceCents: 5000,
    }),
    6000
  );
  assert.equal(
    bookingRegularPrice({
      priceCents: 6000,
      regularPriceCents: 6000,
      salePriceCents: null,
    }),
    null
  );
  // Before the offers: no extra fields.
  assert.equal(bookingRegularPrice({ priceCents: 6000 }), null);
});
