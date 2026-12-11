import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyPercent,
  blockingSale,
  centsToInput,
  createSalesBody,
  currentSales,
  discountedCents,
  eurosToCents,
  overlapConflicts,
  finishedSales,
  hasErrors,
  newSaleForm,
  saleErrorsFrom,
  validateSaleForm,
} from '../../src/lib/admin/sales.js';

const sale = (fields) => ({
  id: 's1',
  serviceId: 'a',
  salePriceCents: 5000,
  startsOn: '2026-12-10',
  endsOn: '2026-12-20',
  startsAt: '2026-12-09T23:00:00.000Z',
  endsAt: '2026-12-20T23:00:00.000Z',
  status: 'scheduled',
  ...fields,
});

const services = [
  { id: 'a', name: 'Tuina', durationMinutes: 60, priceCents: 6000, sales: [] },
  { id: 'b', name: 'Tuina', durationMinutes: 90, priceCents: 8500, sales: [] },
];

test('discountedCents: −15 % rounded to the whole euro', () => {
  assert.equal(discountedCents(6000, 15), 5100);
  assert.equal(discountedCents(8500, 15), 7200); // 72.25 → 72
  assert.equal(discountedCents(4500, '15'), 3800); // 38.25 → 38
  assert.equal(discountedCents(100, 15), null); // 0.85 → 1 € = not lower
  assert.equal(discountedCents(6000, 0), null);
  assert.equal(discountedCents(6000, 100), null);
  assert.equal(discountedCents(6000, 'abc'), null);
});

test('eurosToCents / centsToInput', () => {
  assert.equal(eurosToCents('45'), 4500);
  assert.equal(eurosToCents('45,5'), 4550);
  assert.equal(eurosToCents(' 45.50 € '), 4550);
  assert.equal(eurosToCents('45,555'), null);
  assert.equal(eurosToCents(''), null);
  assert.equal(eurosToCents('-3'), null);
  assert.equal(centsToInput(4500), '45.00');
  assert.equal(centsToInput(4550), '45.50');
  assert.equal(centsToInput(4505), '45.05');
});

test('blockingSale: only an unfinished sale sharing a day', () => {
  const service = { ...services[0], sales: [sale()] };
  assert.equal(blockingSale(service, '2026-12-01', '2026-12-09'), null);
  assert.equal(blockingSale(service, '2026-12-20', '2026-12-25')?.id, 's1');
  assert.equal(blockingSale(service, '2026-12-01', '2026-12-31')?.id, 's1');
  // No end yet: the start day alone.
  assert.equal(blockingSale(service, '2026-12-15', '')?.id, 's1');
  assert.equal(blockingSale(service, '2026-12-21', '')?.id, undefined);
  const over = { ...services[0], sales: [sale({ status: 'finished' })] };
  assert.equal(blockingSale(over, '2026-12-15', '2026-12-16'), null);
});

test('applyPercent: free services get the discounted price', () => {
  const busy = { ...services[1], sales: [sale({ serviceId: 'b' })] };
  const form = {
    ...newSaleForm('2026-12-01'),
    startsOn: '2026-12-15',
    endsOn: '2026-12-31',
  };
  const next = applyPercent(form, [services[0], busy], '15');
  assert.deepEqual(next.rows, { a: { on: true, price: '51.00' } });
});

test('validateSaleForm and createSalesBody', () => {
  const today = '2026-12-01';
  const empty = validateSaleForm(newSaleForm(today), services, today);
  assert.ok(empty.endsOn && empty.form);
  assert.equal(hasErrors(empty), true);

  const form = {
    startsOn: '2026-12-05',
    endsOn: '2026-12-10',
    percents: {},
    rows: {
      a: { on: true, price: '51' },
      b: { on: true, price: '90' },
      c: { on: false, price: '1' },
    },
  };
  const errors = validateSaleForm(form, services, today);
  assert.deepEqual(Object.keys(errors.rows), ['b']); // not below 85 €

  const fixed = {
    ...form,
    rows: { ...form.rows, b: { on: true, price: '72,5' } },
  };
  assert.equal(hasErrors(validateSaleForm(fixed, services, today)), false);
  assert.deepEqual(createSalesBody(fixed, services), {
    startsOn: '2026-12-05',
    endsOn: '2026-12-10',
    items: [
      { serviceId: 'a', salePriceCents: 5100 },
      { serviceId: 'b', salePriceCents: 7250 },
    ],
  });

  const past = validateSaleForm(
    { ...fixed, startsOn: '2026-11-30' },
    services,
    today
  );
  assert.ok(past.startsOn);
  const reversed = validateSaleForm(
    { ...fixed, endsOn: '2026-12-04' },
    services,
    today
  );
  assert.ok(reversed.endsOn);
});

test('currentSales / finishedSales order', () => {
  const list = [
    {
      ...services[0],
      sales: [
        sale({ id: 'old', status: 'finished', endsAt: '2026-11-01T00:00:00Z' }),
        sale({ id: 'next', startsOn: '2027-01-05' }),
      ],
    },
    {
      ...services[1],
      sales: [
        sale({ id: 'now', status: 'active', startsOn: '2026-11-28' }),
        sale({
          id: 'last',
          status: 'finished',
          endsAt: '2026-11-20T00:00:00Z',
        }),
      ],
    },
  ];
  assert.deepEqual(
    currentSales(list).map((row) => row.sale.id),
    ['now', 'next']
  );
  assert.deepEqual(
    finishedSales(list).map((row) => row.sale.id),
    ['last', 'old']
  );
});

test('saleErrorsFrom: fields, rows and overlaps', () => {
  const items = [
    { serviceId: 'a', salePriceCents: 5100 },
    { serviceId: 'b', salePriceCents: 9000 },
  ];
  const invalid = saleErrorsFrom(
    {
      code: 'VALIDATION_FAILED',
      details: {
        errors: [
          { field: ['items', 1, 'salePriceCents'] },
          { field: ['startsOn'] },
        ],
      },
    },
    items
  );
  assert.deepEqual(Object.keys(invalid.rows), ['b']);
  assert.ok(invalid.startsOn);

  const overlap = saleErrorsFrom(
    {
      code: 'SALE_OVERLAP',
      details: {
        saleConflicts: [
          {
            itemIndex: 0,
            serviceId: 'a',
            sale: { startsOn: '2026-12-10', endsOn: '2026-12-20' },
          },
        ],
      },
    },
    items,
    undefined,
    (date) => `<${date}>`
  );
  assert.match(overlap.rows.a, /<2026-12-10>.*<2026-12-20>/);
});

test('overlapConflicts: one line per service of a 409 SALE_OVERLAP', () => {
  const error = {
    code: 'SALE_OVERLAP',
    details: {
      saleConflicts: [
        {
          itemIndex: 0,
          serviceId: 's1',
          serviceName: 'Massage Tuina',
          sale: { id: 'a', startsOn: '2026-12-10', endsOn: '2026-12-20' },
        },
        {
          itemIndex: 1,
          serviceId: 's1',
          serviceName: 'Massage Tuina',
          sale: { id: 'a', startsOn: '2026-12-10', endsOn: '2026-12-20' },
        },
        { itemIndex: 2, serviceId: 's2', serviceName: 'Madérothérapie' },
      ],
    },
  };
  assert.deepEqual(overlapConflicts(error), [
    {
      serviceId: 's1',
      serviceName: 'Massage Tuina',
      startsOn: '2026-12-10',
      endsOn: '2026-12-20',
    },
    {
      serviceId: 's2',
      serviceName: 'Madérothérapie',
      startsOn: null,
      endsOn: null,
    },
  ]);
  assert.deepEqual(overlapConflicts({ code: 'SALE_BUSY' }), []);
  assert.deepEqual(overlapConflicts(null), []);
});
