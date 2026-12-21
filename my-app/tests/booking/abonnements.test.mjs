import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ABONNEMENTS,
  abonnementGroups,
  abonnementSummary,
  abonnementsOf,
  sessionColumns,
} from '../../src/content/abonnements.js';

// Single sessions of the API (staging, 2026-12-02).
const TUINA = { 60: 8500, 90: 12000, 120: 15500 };
const ENDO = { 45: 11000 };

const tuina = ABONNEMENTS.find((item) => item.key === 'tuina');
const endo = ABONNEMENTS.find((item) => item.key === 'endospheres');

test('Tuina: per session and saving (Planity prices, 2026-12-21)', () => {
  const groups = abonnementGroups(tuina, (minutes) => TUINA[minutes]);
  const cells = groups.map((group) =>
    group.options.map((o) => [o.perSessionCents, o.percent])
  );
  assert.deepEqual(cells, [
    [
      [7800, 8],
      [7500, 11],
    ],
    [
      [11000, 8],
      // Planity: 10 × 1 h 30 costs more than 10 single sessions — no saving.
      [14000, null],
    ],
    [
      [14200, 8],
      [13900, 10],
    ],
  ]);
  assert.deepEqual(abonnementSummary(groups), {
    minPerSessionCents: 7500,
    maxPercent: 11,
  });
  assert.deepEqual(sessionColumns(groups), [5, 10]);
});

test('Endosphères: half body compared, full body not', () => {
  const groups = abonnementGroups(endo, (minutes) => ENDO[minutes]);
  assert.deepEqual(
    groups[0].options.map((o) => o.percent),
    [9, 18, 27, 36]
  );
  assert.deepEqual(groups[1].options, [
    { sessions: 12, priceCents: 150000, perSessionCents: 12500, percent: null },
  ]);
  assert.deepEqual(abonnementSummary(groups), {
    minPerSessionCents: 7000,
    maxPercent: 36,
  });
});

test('sportif: Planity prices, « 1 h » compared with the 55 min session', () => {
  const sportif = ABONNEMENTS.find((item) => item.key === 'sportif');
  const SPORTIF = { 55: 10000, 90: 14300, 120: 18500 };
  const groups = abonnementGroups(sportif, (minutes) => SPORTIF[minutes]);
  assert.deepEqual(
    groups.map((g) => g.options.map((o) => [o.perSessionCents, o.percent])),
    [
      [
        [9300, 7],
        [8600, 14],
      ],
      [
        [13300, 6],
        [13300, 6],
      ],
      [[17200, 7]],
    ]
  );
  assert.deepEqual(sessionColumns(groups), [5, 10]);
  assert.deepEqual(
    abonnementsOf('specifiques').map((item) => item.key),
    ['sportif']
  );
});

test('no single price: no saving shown', () => {
  const groups = abonnementGroups(tuina, () => null);
  assert.ok(groups.every((g) => g.options.every((o) => o.percent === null)));
  assert.equal(abonnementSummary(groups).maxPercent, 0);
});

test('abonnementsOf: by category', () => {
  assert.deepEqual(
    abonnementsOf('chinois').map((item) => item.key),
    ['tuina']
  );
  assert.deepEqual(abonnementsOf('detente'), []);
});
