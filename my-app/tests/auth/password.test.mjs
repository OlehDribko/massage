import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isStrongPassword,
  isWrongPassword,
  passwordErrors,
  passwordMode,
} from '../../src/lib/account/password.js';

test('mode: Google only adds, a password changes, current asked without Google', () => {
  assert.deepEqual(passwordMode(['google.com']), {
    mode: 'add',
    asksCurrent: false,
    hasPassword: false,
    hasGoogle: true,
  });
  assert.equal(passwordMode(['google.com', 'password']).mode, 'change');
  assert.equal(passwordMode(['google.com', 'password']).asksCurrent, false);
  assert.equal(passwordMode(['password']).asksCurrent, true);
  assert.equal(passwordMode().mode, 'add');
});

test('strength: 8 characters with a letter and a digit', () => {
  assert.equal(isStrongPassword('Sunny2026'), true);
  assert.equal(isStrongPassword('Сонце2026'), true);
  assert.equal(isStrongPassword('abc123'), false);
  assert.equal(isStrongPassword('abcdefgh'), false);
  assert.equal(isStrongPassword('12345678'), false);
});

test('errors: too short, missing repeat, mismatch, missing current', () => {
  assert.deepEqual(
    Object.keys(passwordErrors({ password: 'abc', repeat: '' })),
    ['password', 'repeat']
  );
  assert.match(
    passwordErrors({ password: 'Sunny2026', repeat: 'Sunny2025' }).repeat,
    /correspondent/
  );
  assert.deepEqual(
    passwordErrors({ password: 'Sunny2026', repeat: 'Sunny2026' }),
    {}
  );
  assert.deepEqual(
    Object.keys(
      passwordErrors(
        { current: '', password: 'Sunny2026', repeat: 'Sunny2026' },
        { asksCurrent: true }
      )
    ),
    ['current']
  );
});

test('wrong current password: every Firebase spelling', () => {
  for (const code of [
    'auth/wrong-password',
    'auth/invalid-credential',
    'auth/invalid-login-credentials',
  ]) {
    assert.equal(isWrongPassword({ code }), true);
  }
  assert.equal(isWrongPassword({ code: 'auth/network-request-failed' }), false);
});
