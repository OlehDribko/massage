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

test('Tuina: per session and saving as in the mock-up', () => {
  const groups = abonnementGroups(tuina, (minutes) => TUINA[minutes]);
  const cells = groups.map((group) =>
    group.options.map((o) => [o.perSessionCents, o.percent])
  );
  assert.deepEqual(cells, [
    [
      [7200, 15],
      [6800, 20],
    ],
    [
      [10800, 10],
      [10200, 15],
    ],
    [
      [14400, 7],
      [13000, 16],
    ],
  ]);
  assert.deepEqual(abonnementSummary(groups), {
    minPerSessionCents: 6800,
    maxPercent: 20,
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

test('sportif: 5 séances, « 1 h » compared with the 55 min session', () => {
  const sportif = ABONNEMENTS.find((item) => item.key === 'sportif');
  const SPORTIF = { 55: 10000, 90: 14300, 120: 18500 };
  const groups = abonnementGroups(sportif, (minutes) => SPORTIF[minutes]);
  assert.deepEqual(
    groups.map((g) => g.options.map((o) => [o.perSessionCents, o.percent])),
    [[[8700, 13]], [[13700, 4]]]
  );
  assert.deepEqual(sessionColumns(groups), [5]);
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
