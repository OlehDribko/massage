import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  contentSecurityPolicy,
  securityHeaders,
} from '../../src/config/security.mjs';

const directives = (policy) =>
  Object.fromEntries(
    policy.split('; ').map((part) => {
      const [name, ...values] = part.split(' ');
      return [name, values];
    })
  );

const ENV = {
  apiBaseUrl: 'https://api.example-massage.fr/',
  authDomain: 'massage-fr.firebaseapp.com',
};

test('baseline headers, CSP report-only, noindex while not indexable', () => {
  const headers = Object.fromEntries(
    securityHeaders(ENV).map(({ key, value }) => [key, value])
  );
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.match(headers['Permissions-Policy'], /camera=\(\)/);
  assert.ok(headers['Content-Security-Policy-Report-Only']);
  assert.equal(headers['Content-Security-Policy'], undefined);
  assert.equal(headers['X-Robots-Tag'], 'noindex');

  const indexable = securityHeaders({ ...ENV, indexable: true });
  assert.ok(!indexable.some(({ key }) => key === 'X-Robots-Tag'));
});

test('CSP allows the API, Firebase Auth and Google sign-in only', () => {
  const csp = directives(contentSecurityPolicy(ENV));
  assert.deepEqual(csp['connect-src'], [
    "'self'",
    'https://api.example-massage.fr',
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
  ]);
  assert.ok(csp['frame-src'].includes('https://massage-fr.firebaseapp.com'));
  assert.ok(csp['script-src'].includes('https://apis.google.com'));
  assert.ok(!csp['script-src'].includes("'unsafe-eval'"));
  assert.deepEqual(csp['frame-ancestors'], ["'none'"]);
  assert.deepEqual(csp['object-src'], ["'none'"]);
});

test('development adds eval, websockets and the auth emulator', () => {
  const csp = directives(
    contentSecurityPolicy({
      ...ENV,
      emulatorHost: '127.0.0.1:9099',
      dev: true,
    })
  );
  assert.ok(csp['script-src'].includes("'unsafe-eval'"));
  assert.ok(csp['connect-src'].includes('http://127.0.0.1:9099'));
  assert.ok(csp['connect-src'].includes('ws:'));
  // The emulator never reaches a production policy.
  const prod = directives(
    contentSecurityPolicy({ ...ENV, emulatorHost: '127.0.0.1:9099' })
  );
  assert.ok(!prod['connect-src'].includes('http://127.0.0.1:9099'));
});
