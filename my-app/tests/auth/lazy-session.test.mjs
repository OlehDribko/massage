import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ACCOUNT_HINT_KEY,
  readAccountHint,
} from '../../src/lib/auth/accountHint.js';
import { accountStatus } from '../../src/lib/auth/session.js';
import { bookingAccount, missingSteps } from '../../src/lib/booking/flow.js';

// The lazy session (src/components/auth/AuthProvider.jsx) starts on public
// pages only for a remembered account: readAccountHint() decides.
function withStorage(value, fn) {
  const store = new Map(value === undefined ? [] : [[ACCOUNT_HINT_KEY, value]]);
  globalThis.window = {};
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null };
  try {
    return fn();
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
}

test('account hint: only member / guest are trusted', () => {
  assert.equal(withStorage('member', readAccountHint), 'member');
  assert.equal(withStorage('guest', readAccountHint), 'guest');
  assert.equal(withStorage(undefined, readAccountHint), null);
  assert.equal(withStorage('admin', readAccountHint), null);
  // Server render: no window, no session start.
  assert.equal(readAccountHint(), null);
});

test('account hint: storage disabled → null, never throws', () => {
  globalThis.window = {};
  globalThis.localStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
  };
  try {
    assert.equal(readAccountHint(), null);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

test('no user once the session is known = guest; before = loading', () => {
  const base = { phase: 'ready', error: null, user: null };
  assert.equal(accountStatus({ ...base, sessionKnown: true }), 'guest');
  assert.equal(
    accountStatus({ ...base, phase: 'idle', sessionKnown: false }),
    'loading'
  );
});

test('booking without any user shows the account step, as for a guest', () => {
  const account = bookingAccount({
    enabled: true,
    status: 'guest',
    blockers: null,
    profileStatus: 'idle',
  });
  assert.equal(account, 'missing');
  assert.deepEqual(missingSteps(null), ['anonymous_session']);
});
