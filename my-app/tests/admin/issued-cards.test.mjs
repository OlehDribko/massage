import assert from 'node:assert/strict';
import { test } from 'node:test';

import { giftCardAbonnements } from '../../src/content/abonnements.js';
import {
  abonnementOf,
  addMonthsClamped,
  emailRows,
  formAudiences,
  formSender,
  hasFailedEmail,
  hasIssueErrors,
  issueBody,
  issueErrorsFrom,
  isErased,
  newIssueForm,
  sameAddress,
  senderLabel,
  validateIssueForm,
  withDefaultValidity,
  withIssuedOn,
  withPrestation,
} from '../../src/lib/admin/issuedCards.js';

const services = [
  { id: 'tuina-60', name: 'Massage Tuina', durationMinutes: 60 },
  { id: 'tuina-90', name: 'Massage Tuina', durationMinutes: 90 },
  { id: 'endo-45', name: 'Endosphères', durationMinutes: 45 },
];
const tuina = { key: 'tuina', variants: services.slice(0, 2) };
const endo = { key: 'endo', variants: [services[2]] };

const filled = (fields = {}) => ({
  ...newIssueForm('2026-12-02'),
  recipientEmailShown: true,
  recipientEmailShown: true,
  sender: {
    firstName: ' Marie ',
    lastName: 'Dupont',
    email: 'Marie@Example.fr ',
  },
  recipient: {
    firstName: 'Paul',
    lastName: 'Martin',
    email: 'paul@example.fr',
  },
  prestationKey: 'tuina',
  serviceId: 'tuina-60',
  serialNumber: ' CC-2026-0004 ',
  ...fields,
});

test('validity: 6 calendar months, clamped to the end of the month', () => {
  assert.equal(addMonthsClamped('2026-12-02', 6), '2027-06-02');
  assert.equal(addMonthsClamped('2026-08-31', 6), '2027-02-28');
  assert.equal(addMonthsClamped('2027-08-31', 6), '2028-02-29');
  assert.equal(addMonthsClamped('2026-10-15', 6), '2027-04-15');
  assert.equal(newIssueForm('2026-12-02').validUntil, '2027-06-02');
});

test('the end date follows the issue date until the admin changes it', () => {
  const form = withIssuedOn(newIssueForm('2026-12-02'), '2026-12-10');
  assert.equal(form.validUntil, '2027-06-10');
  const edited = { ...form, validUntil: '2027-01-31', validUntilEdited: true };
  assert.equal(withIssuedOn(edited, '2026-12-20').validUntil, '2027-01-31');
});

test('a massage with one duration is chosen at once', () => {
  const form = newIssueForm('2026-12-02');
  assert.equal(withPrestation(form, endo).serviceId, 'endo-45');
  assert.equal(withPrestation(form, tuina).serviceId, '');
  const chosen = { ...form, serviceId: 'tuina-90' };
  assert.equal(withPrestation(chosen, tuina).serviceId, 'tuina-90');
  assert.equal(withPrestation(chosen, endo).serviceId, 'endo-45');
});

test('a filled form is valid; the body is trimmed, e-mails in lower case', () => {
  const form = filled();
  assert.equal(hasIssueErrors(validateIssueForm(form, services)), false);
  assert.deepEqual(issueBody(form), {
    kind: 'service',
    serviceId: 'tuina-60',
    serialNumber: 'CC-2026-0004',
    sender: {
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'marie@example.fr',
    },
    recipient: {
      firstName: 'Paul',
      lastName: 'Martin',
      email: 'paul@example.fr',
    },
    issuedOn: '2026-12-02',
    validUntil: '2027-06-02',
  });
});

test('amount card: euros with a comma or a dot', () => {
  const form = filled({ kind: 'amount', amount: '120,50' });
  assert.equal(hasIssueErrors(validateIssueForm(form, services)), false);
  const body = issueBody(form);
  assert.equal(body.amountCents, 12050);
  assert.equal('serviceId' in body, false);
  assert.ok(validateIssueForm({ ...form, amount: '0' }, services).amount);
  assert.ok(validateIssueForm({ ...form, amount: 'abc' }, services).amount);
});

test('missing and wrong fields are reported by path', () => {
  const form = filled({
    sender: { firstName: '', lastName: 'Dupont', email: 'nope' },
    serviceId: '',
    serialNumber: 'CC#1',
    validUntil: '2026-11-30',
  });
  const errors = validateIssueForm(form, services);
  assert.deepEqual(Object.keys(errors).sort(), [
    'sender.email',
    'serialNumber',
    'serviceId',
    'validUntil',
  ]);
  assert.ok(
    validateIssueForm(filled({ prestationKey: '', serviceId: '' }), services)
      .prestationKey
  );
});

test('server errors land on their fields', () => {
  const errors = issueErrorsFrom({
    code: 'VALIDATION_FAILED',
    details: {
      errors: [
        { field: ['recipient', 'email'], message: 'must be an email address' },
        { field: ['amountCents'], message: 'is too large' },
      ],
    },
  });
  assert.deepEqual(Object.keys(errors).sort(), ['amount', 'recipient.email']);
  assert.ok(issueErrorsFrom({ code: 'GIFT_CARD_SERIAL_TAKEN' }).serialNumber);
  assert.ok(issueErrorsFrom({ code: 'SERVICE_NOT_FOUND' }).serviceId);
});

test('same address for both: one e-mail', () => {
  assert.equal(sameAddress(filled()), false);
  assert.equal(
    sameAddress(
      filled({
        recipient: {
          firstName: 'P',
          lastName: 'M',
          email: ' MARIE@example.fr',
        },
      })
    ),
    true
  );
});

test('e-mail rows of a card: the sender row only when it was sent', () => {
  const card = {
    sender: { firstName: 'Marie', lastName: 'Dupont', email: 'm@x.fr' },
    recipient: { firstName: 'Paul', lastName: 'Martin', email: 'p@x.fr' },
    emails: {
      sender: { status: 'sent', reason: null, requestedAt: 'x' },
      recipient: { status: 'failed', reason: 'bounced', requestedAt: 'x' },
    },
  };
  assert.deepEqual(
    emailRows(card).map((row) => [row.who, row.name, row.status]),
    [
      ['sender', 'Marie Dupont', 'sent'],
      ['recipient', 'Paul Martin', 'failed'],
    ]
  );
  const one = {
    ...card,
    emails: { sender: null, recipient: card.emails.recipient },
  };
  assert.deepEqual(
    emailRows(one).map((row) => row.who),
    ['recipient']
  );
});

test('a card with erased names and e-mails', () => {
  const card = {
    sender: null,
    recipient: null,
    personalDataErasedAt: '2028-06-03T08:00:00.000Z',
    emails: {
      sender: { status: 'failed', reason: 'x', requestedAt: 'x' },
      recipient: { status: 'sent', reason: null, requestedAt: 'x' },
    },
  };
  assert.equal(isErased(card), true);
  assert.equal(hasFailedEmail(card), false);
  assert.deepEqual(
    emailRows(card).map((row) => [row.who, row.name, row.email]),
    [
      ['sender', null, null],
      ['recipient', null, null],
    ]
  );
});

test('the buyer’s e-mail is required, their names optional', () => {
  const none = filled({ sender: { firstName: '', lastName: ' ', email: '' } });
  assert.deepEqual(Object.keys(validateIssueForm(none, services)), [
    'sender.email',
  ]);
  assert.equal('sender' in issueBody(none), false);
  assert.equal(formSender(none), null);

  const mail = filled({
    sender: { firstName: '', lastName: '', email: ' A@B.fr' },
  });
  assert.deepEqual(issueBody(mail).sender, { email: 'a@b.fr' });
  assert.equal(formSender(mail), 'A@B.fr');

  const first = filled({
    sender: { firstName: 'Marie', lastName: '', email: 'm@b.fr' },
  });
  assert.deepEqual(issueBody(first).sender, {
    firstName: 'Marie',
    email: 'm@b.fr',
  });
  assert.equal(formSender(first), 'Marie');

  const wrong = filled({
    sender: { firstName: '', lastName: '', email: 'nope' },
  });
  assert.deepEqual(Object.keys(validateIssueForm(wrong, services)), [
    'sender.email',
  ]);
});

test('a card without a giver is not an erased card', () => {
  const card = {
    sender: null,
    recipient: { firstName: 'Paul', lastName: 'Martin', email: 'p@x.fr' },
    personalDataErasedAt: null,
    emails: {
      sender: null,
      recipient: { status: 'sent', reason: null, requestedAt: 'x' },
    },
  };
  assert.equal(isErased(card), false);
  assert.equal(senderLabel(card.sender), null);
  assert.equal(
    senderLabel({ firstName: null, lastName: 'Dupont', email: null }),
    'Dupont'
  );
  assert.deepEqual(
    emailRows(card).map((row) => row.who),
    ['recipient']
  );
});

test('abonnement card: a package of the site, sent as name, sessions and duration', () => {
  const packages = giftCardAbonnements();
  const keys = packages.map((item) => item.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(
    packages.find((item) => item.key === 'tuina:0:5'),
    {
      key: 'tuina:0:5',
      abonnement: packages[0].abonnement,
      name: 'Abonnement Massage Tuina',
      sessions: 5,
      durationMinutes: 60,
      priceCents: 39000,
    }
  );
  assert.equal(
    packages.find((item) => item.key === 'endospheres:0:6').name,
    'Cure Endosphères · ½ corps'
  );
  for (const item of packages) {
    assert.ok(item.name.length >= 1 && item.name.length <= 120, item.key);
    assert.ok(item.sessions >= 2 && item.sessions <= 50, item.key);
    assert.ok(item.durationMinutes >= 15 && item.durationMinutes <= 240);
  }

  const none = filled({ kind: 'abonnement' });
  assert.deepEqual(Object.keys(validateIssueForm(none, services)), [
    'abonnementKey',
  ]);
  const form = filled({ kind: 'abonnement', abonnementKey: 'tuina:0:5' });
  assert.equal(hasIssueErrors(validateIssueForm(form, services)), false);
  assert.equal(abonnementOf(form).priceCents, 39000);
  const body = issueBody(form);
  assert.equal(body.kind, 'abonnement');
  assert.deepEqual(body.abonnement, {
    name: 'Abonnement Massage Tuina',
    sessions: 5,
    durationMinutes: 60,
  });
  assert.equal('serviceId' in body, false);
  assert.equal('amountCents' in body, false);

  assert.deepEqual(
    issueErrorsFrom({
      code: 'VALIDATION_FAILED',
      details: { errors: [{ field: ['abonnement', 'sessions'] }] },
    }),
    { abonnementKey: 'Cet abonnement est refusé : choisissez-en un autre.' }
  );
});

test('the recipient’s e-mail is optional: sent only when its field is open', () => {
  const closed = filled({ recipientEmailShown: false });
  assert.equal(hasIssueErrors(validateIssueForm(closed, services)), false);
  assert.deepEqual(issueBody(closed).recipient, {
    firstName: 'Paul',
    lastName: 'Martin',
  });
  assert.deepEqual(formAudiences(closed), ['sender']);
  assert.equal(sameAddress(closed), false);

  const empty = filled({
    recipient: { firstName: 'Paul', lastName: 'Martin', email: ' ' },
  });
  assert.equal(hasIssueErrors(validateIssueForm(empty, services)), false);
  assert.equal('email' in issueBody(empty).recipient, false);

  const wrong = filled({
    recipient: { firstName: 'Paul', lastName: 'Martin', email: 'nope' },
  });
  assert.deepEqual(Object.keys(validateIssueForm(wrong, services)), [
    'recipient.email',
  ]);
  assert.deepEqual(formAudiences(filled()), ['sender', 'recipient']);
  const same = filled({
    recipient: {
      firstName: 'Paul',
      lastName: 'Martin',
      email: 'marie@example.fr',
    },
  });
  assert.deepEqual(formAudiences(same), ['recipient']);

  const names = filled({
    recipient: { firstName: '', lastName: '', email: '' },
  });
  assert.deepEqual(Object.keys(validateIssueForm(names, services)).sort(), [
    'recipient.firstName',
    'recipient.lastName',
  ]);
});

test('a card sent to the buyer only: one e-mail row, the buyer’s', () => {
  const card = {
    sender: { firstName: 'Marie', lastName: 'Dupont', email: 'm@b.fr' },
    recipient: { firstName: 'Paul', lastName: 'Martin', email: null },
    emails: { sender: { status: 'sent' }, recipient: null },
  };
  assert.deepEqual(emailRows(card), [
    { who: 'sender', name: 'Marie Dupont', email: 'm@b.fr', status: 'sent' },
  ]);
  assert.equal(isErased(card), false);
});

test('the default validity comes back after a change', () => {
  const form = {
    ...newIssueForm('2026-12-02'),
    validUntil: '2027-01-31',
    validUntilEdited: true,
  };
  const back = withDefaultValidity(form);
  assert.equal(back.validUntil, '2027-06-02');
  assert.equal(back.validUntilEdited, false);
});
