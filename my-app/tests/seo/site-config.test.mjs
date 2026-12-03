import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resolveSiteConfig } from '../../src/config/siteEnv.mjs';

const DOMAIN = 'https://www.massage-exemple.fr';

test('no domain, no flags: development, noindex', () => {
  assert.deepEqual(resolveSiteConfig({}), {
    siteUrl: null,
    appEnv: 'development',
    indexable: false,
  });
});

test('indexable only with production + SITE_INDEXABLE=true + domain', () => {
  const env = {
    NEXT_PUBLIC_SITE_URL: `${DOMAIN}/`,
    APP_ENV: 'production',
    SITE_INDEXABLE: 'true',
  };
  assert.deepEqual(resolveSiteConfig(env), {
    siteUrl: DOMAIN,
    appEnv: 'production',
    indexable: true,
  });
  // Each condition missing keeps the build out of the index.
  assert.equal(
    resolveSiteConfig({ ...env, SITE_INDEXABLE: undefined }).indexable,
    false
  );
  assert.equal(
    resolveSiteConfig({ ...env, SITE_INDEXABLE: '1' }).indexable,
    false
  );
  assert.equal(
    resolveSiteConfig({ ...env, NEXT_PUBLIC_SITE_URL: '' }).indexable,
    false
  );
  for (const appEnv of ['staging', 'preview', 'development', 'prod', '']) {
    assert.equal(
      resolveSiteConfig({ ...env, APP_ENV: appEnv }).indexable,
      false,
      appEnv
    );
  }
});

test('platform and local hosts never become the site URL', () => {
  const warnings = [];
  for (const url of [
    'https://massage-e9zb.vercel.app',
    'https://deploy-preview-3--massage.netlify.app',
    'http://www.massage-exemple.fr',
    'https://localhost:3000',
    'not a url',
  ]) {
    const config = resolveSiteConfig(
      {
        NEXT_PUBLIC_SITE_URL: url,
        APP_ENV: 'production',
        SITE_INDEXABLE: 'true',
      },
      (message) => warnings.push(message)
    );
    assert.equal(config.siteUrl, null, url);
    assert.equal(config.indexable, false, url);
  }
  assert.ok(warnings.length >= 5);
});

test('a preview may know the domain (canonical) and stay noindex', () => {
  const config = resolveSiteConfig({
    NEXT_PUBLIC_SITE_URL: DOMAIN,
    APP_ENV: 'preview',
    SITE_INDEXABLE: 'true',
  });
  assert.equal(config.siteUrl, DOMAIN);
  assert.equal(config.indexable, false);
});
