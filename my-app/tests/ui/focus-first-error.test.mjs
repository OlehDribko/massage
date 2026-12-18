import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ERROR_SELECTOR,
  firstError,
  focusTarget,
} from '../../src/lib/focusFirstError.js';

const element = ({ field = false, text = '' } = {}) => ({
  matches: (selector) => field && selector === '[aria-invalid="true"]',
  textContent: text,
});

test('firstError: the first field or non-empty message, in page order', () => {
  const emptyAlert = element();
  const message = element({ text: 'Réessayez.' });
  const field = element({ field: true });
  const root = (list) => ({
    querySelectorAll: (selector) => {
      assert.equal(selector, ERROR_SELECTOR);
      return list;
    },
  });
  assert.equal(firstError(root([emptyAlert, field, message])), field);
  assert.equal(firstError(root([emptyAlert, message])), message);
  assert.equal(firstError(root([emptyAlert])), null);
  assert.equal(firstError(root([])), null);
  assert.equal(firstError(null), null);
});

test('focusTarget: the field itself, or the first focusable inside a message', () => {
  const input = { matches: () => true };
  assert.equal(focusTarget(input), input);
  const button = { name: 'save anyway' };
  const alert = { matches: () => false, querySelector: () => button };
  assert.equal(focusTarget(alert), button);
  const text = { matches: () => false, querySelector: () => null };
  assert.equal(focusTarget(text), null);
  assert.equal(focusTarget(null), null);
});
