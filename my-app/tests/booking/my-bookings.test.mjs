import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  filterHistory,
  lastEvent,
  mapsUrl,
  rescheduleUntil,
  splitBookings,
} from '../../src/lib/booking/myBookings.js';

const booking = (
  id,
  startsAt,
  status = 'confirmed',
  phase = 'upcoming',
  extra = {}
) => ({
  id,
  startsAt,
  status,
  phase,
  createdAt: '2026-11-01T10:00:00.000Z',
  history: [{ type: 'created', at: '2026-11-01T10:00:00.000Z' }],
  ...extra,
});

test('split: not ended confirmed ones first (earliest first), the rest latest first', () => {
  const { upcoming, history } = splitBookings([
    booking('later', '2026-12-10T09:00:00.000Z'),
    booking('now', '2026-12-01T09:00:00.000Z', 'confirmed', 'in_progress'),
    booking('old', '2026-11-01T09:00:00.000Z', 'confirmed', 'finished'),
    booking('gone', '2026-12-05T09:00:00.000Z', 'cancelled', 'cancelled'),
  ]);
  assert.deepEqual(
    upcoming.map((b) => b.id),
    ['now', 'later']
  );
  assert.deepEqual(
    history.map((b) => b.id),
    ['gone', 'old']
  );
});

test('history filter: all, past (not cancelled), cancelled', () => {
  const history = [
    booking('a', '2026-11-02T09:00:00.000Z', 'cancelled', 'cancelled'),
    booking('b', '2026-11-01T09:00:00.000Z', 'confirmed', 'finished'),
  ];
  assert.equal(filterHistory(history, 'all').length, 2);
  assert.deepEqual(
    filterHistory(history, 'past').map((b) => b.id),
    ['b']
  );
  assert.deepEqual(
    filterHistory(history, 'cancelled').map((b) => b.id),
    ['a']
  );
});

test('last event: the last history entry, else the creation', () => {
  const moved = booking(
    'm',
    '2026-12-01T09:00:00.000Z',
    'confirmed',
    'upcoming',
    {
      history: [
        { type: 'created', at: '2026-11-01T10:00:00.000Z' },
        { type: 'rescheduled', at: '2026-11-02T10:00:00.000Z' },
      ],
    }
  );
  assert.equal(lastEvent(moved).type, 'rescheduled');
  assert.deepEqual(lastEvent({ createdAt: 'x' }), { type: 'created', at: 'x' });
});

test('reschedule limit: only from the API (working hours); none when cancelled', () => {
  const start = '2026-12-01T09:00:00.000Z';
  // Without `deadlines` the client cannot know the working hours: no limit.
  assert.equal(rescheduleUntil(booking('a', start)), null);
  assert.equal(
    rescheduleUntil(
      booking('b', start, 'confirmed', 'upcoming', {
        deadlines: {
          rescheduleUntil: '2026-11-30T20:00:00.000Z',
          cancelUntil: start,
        },
      })
    ),
    '2026-11-30T20:00:00.000Z'
  );
  assert.equal(
    rescheduleUntil(booking('c', start, 'cancelled', 'cancelled')),
    null
  );
});

test('maps: Apple Maps on iPhone and iPad, Google Maps elsewhere', () => {
  const address = '23 rue Castéja, 33000 Bordeaux';
  assert.match(
    mapsUrl(address, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' }),
    /^https:\/\/maps\.apple\.com\/\?daddr=/
  );
  assert.match(
    mapsUrl(address, { userAgent: 'Mozilla/5.0 (Macintosh)', touchPoints: 5 }),
    /maps\.apple\.com/
  );
  assert.match(
    mapsUrl(address, { userAgent: 'Mozilla/5.0 (Linux; Android 15)' }),
    /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/
  );
  assert.match(mapsUrl(address), /google\.com/);
});
