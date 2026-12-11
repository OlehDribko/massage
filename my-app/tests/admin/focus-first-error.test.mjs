import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ERROR_SELECTOR,
  firstError,
  focusTarget,
} from '../../src/lib/admin/focusFirstError.js';

test('firstError: the first field or alert in page order, else null', () => {
  const field = { name: 'price' };
  const root = {
    querySelector: (selector) => {
      assert.equal(selector, ERROR_SELECTOR);
      return field;
    },
  };
  assert.equal(firstError(root), field);
  assert.equal(firstError({ querySelector: () => null }), null);
  assert.equal(firstError(null), null);
});

test('focusTarget: the field itself, or the first focusable inside an alert', () => {
  const input = { matches: () => true };
  assert.equal(focusTarget(input), input);
  const button = { name: 'save anyway' };
  const alert = { matches: () => false, querySelector: () => button };
  assert.equal(focusTarget(alert), button);
  const text = { matches: () => false, querySelector: () => null };
  assert.equal(focusTarget(text), null);
  assert.equal(focusTarget(null), null);
});
