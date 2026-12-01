import assert from 'node:assert/strict';
import test from 'node:test';

import { CONSENT_VERSION, parseConsent } from '../../src/lib/consent.js';

const DAY = 24 * 60 * 60 * 1000;
const at = '2026-12-01T10:00:00.000Z';
const now = Date.parse(at);
const stored = (optional, version = CONSENT_VERSION) =>
  JSON.stringify({ version, optional, at });

test('consent: an acceptance holds 13 months, a refusal 6', () => {
  assert.deepEqual(parseConsent(stored(true), now + 300 * DAY), {
    optional: true,
    at,
  });
  assert.equal(parseConsent(stored(true), now + 400 * DAY), null);
  assert.deepEqual(parseConsent(stored(false), now + 150 * DAY), {
    optional: false,
    at,
  });
  assert.equal(parseConsent(stored(false), now + 190 * DAY), null);
});

test('consent: another version, a broken or missing value asks again', () => {
  assert.equal(parseConsent(stored(true, CONSENT_VERSION + 1), now), null);
  assert.equal(parseConsent('{oops', now), null);
  assert.equal(parseConsent(null, now), null);
  assert.equal(
    parseConsent(JSON.stringify({ version: CONSENT_VERSION }), now),
    null
  );
});
