import assert from 'node:assert/strict';
import { test } from 'node:test';

import { REVIEW_QUOTES } from '../../src/content/i18n/reviewQuotes.js';
import { REVIEWS } from '../../src/content/reviews.js';

test('every Planity review has an English, Ukrainian and Russian text', () => {
  for (const { quote } of REVIEWS.items) {
    const translations = REVIEW_QUOTES[quote];
    assert.ok(translations, `no translation for « ${quote} »`);
    for (const locale of ['en', 'uk', 'ru']) {
      assert.ok(
        translations[locale]?.trim(),
        `${locale} missing for « ${quote} »`
      );
    }
  }
});

test('no translation is left for a review that is gone', () => {
  const quotes = new Set(REVIEWS.items.map((review) => review.quote));
  for (const quote of Object.keys(REVIEW_QUOTES)) {
    assert.ok(quotes.has(quote), `unused translation: « ${quote} »`);
  }
});
