/* Legal pages in English (translation; the French version prevails). */

export const pending = 'to be completed';

export const notice = (d) => ({
  title: 'Legal notice',
  description: `Publisher, hosting and legal information of the ${d.name} website.`,
  updated: `Last updated: ${d.updated}`,
  sections: [
    {
      id: 'editeur',
      heading: 'Publisher',
      body: [
        {
          list: [
            `Trade name: ${d.name}`,
            `Operator: ${d.owner}`,
            `Legal status: ${d.status}`,
            `SIRET: ${d.siret}`,
            `VAT: ${d.vat}`,
            `Address: ${d.address}`,
            `Phone: ${d.phone}`,
            `E-mail: ${d.email}`,
          ],
        },
        `Publication director: ${d.publisher}.`,
      ],
    },
    {
      id: 'hebergement',
      heading: 'Hosting',
      body: [
        {
          list: [
            'Website: Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, United States — vercel.com',
            'Booking server and database: Amazon Web Services EMEA SARL, 38 avenue John F. Kennedy, L-1855 Luxembourg; data hosted in the Paris region (European Union) — aws.amazon.com',
          ],
        },
      ],
    },
    {
      id: 'activite',
      heading: 'Nature of the activity',
      body: [
        'The massages offered are well-being massages, with no medical or therapeutic purpose. They replace neither a diagnosis nor a medical treatment; if in doubt about your health, see a health professional.',
      ],
    },
    {
      id: 'propriete',
      heading: 'Intellectual property',
      body: [
        'The texts, photographs, videos, logos and graphics of the website are protected. Any reproduction without written permission is prohibited. Client reviews are quoted as published on Planity.',
      ],
    },
    {
      id: 'donnees',
      heading: 'Personal data and cookies',
      body: [
        'How your data is processed and how cookies are used is described in the privacy policy.',
      ],
      link: { href: '/confidentialite', label: 'Privacy policy' },
    },
    {
      id: 'langue',
      heading: 'Language',
      body: [
        'The website is available in French, English, Ukrainian and Russian. If the versions differ, the French version prevails.',
      ],
    },
  ],
});

export const privacy = (d) => ({
  title: 'Privacy policy',
  description: `What data ${d.name} collects, why, for how long and what your rights are.`,
  updated: `Last updated: ${d.updated}`,
  sections: [
    {
      id: 'responsable',
      heading: 'Data controller',
      body: [
        `${d.owner} (${d.name}), ${d.address}. For any question about your data: ${d.email}.`,
      ],
    },
    {
      id: 'donnees',
      heading: 'Data collected and purposes',
      body: [
        {
          list: [
            'Client account: name, e-mail address, phone number, sign-in method (Google or password) — to identify you and manage your bookings (performance of the contract).',
            'Bookings: treatment, date and time, history of changes, contact details at the time of booking — to organise your appointments and send confirmations and reminders (performance of the contract).',
            'Gift card requests: amount or treatment, comment, preferred contact method — to contact you and complete the request (pre-contractual steps).',
            'Newsletter: e-mail address and proof of your consent — to send you the studio’s offers and news (consent, which you can withdraw at any time).',
            'Technical data: server security logs — to protect the service (legitimate interest).',
          ],
        },
        'We do not ask for any health data. Please do not mention any in comments; if needed, tell the practitioner in person.',
      ],
    },
    {
      id: 'destinataires',
      heading: 'Recipients and processors',
      body: [
        'Your data is meant for the studio only. It is processed on our behalf by:',
        {
          list: [
            'Vercel Inc. (United States) — website hosting;',
            'Amazon Web Services EMEA SARL (Paris region) — booking server and database;',
            'Google Ireland Ltd — Firebase Authentication, signing in to your account;',
            'Sendinblue SAS / Brevo (France) — sending e-mails and the newsletter.',
          ],
        },
        'Some data may be transferred to the United States (Vercel, Google). These transfers rely on the EU-U.S. Data Privacy Framework or on the European Commission’s standard contractual clauses.',
        'We neither sell nor rent your data.',
      ],
    },
    {
      id: 'duree',
      heading: 'Retention periods',
      body: [
        {
          list: [
            'Account, bookings and gift card requests: as long as your account is active.',
            'After the account is deleted: your name, e-mail address and phone number are erased at once; the history of appointments is anonymised two years after the deletion (at the latest one month after that period).',
            'Newsletter: until you unsubscribe (link in every e-mail or in your client area).',
            'Security logs: a few months at most.',
          ],
        },
      ],
    },
    {
      id: 'droits',
      heading: 'Your rights',
      body: [
        'You may access, correct and erase your data, restrict or object to its processing, ask for its portability and withdraw your consent at any time. You may also set instructions about your data after your death.',
        `Your contact details can be changed in your client area, where you can also delete your account. For any other request: ${d.email}. We answer within one month.`,
        'If you believe your rights are not respected, you may lodge a complaint with the CNIL (cnil.fr, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07).',
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies and local storage',
      body: [
        'The website only uses cookies and storage needed for it to work; they do not require your consent:',
        {
          list: [
            'site_locale (cookie, 12 months) — the chosen language;',
            'admin_locale (cookie, 12 months) — the language of the admin area;',
            'Firebase Authentication (browser storage) — keeping you signed in;',
            'account-hint (local storage) — showing your account entry straight away;',
            'cookie-consent (local storage, 6 to 13 months) — remembering your cookie choice.',
          ],
        },
        'No advertising or audience measurement cookies are used. If a service that needs your consent is added (map, payment, statistics), it will only start after your choice in the banner.',
      ],
      consentButton: 'Cookie settings',
    },
    {
      id: 'securite',
      heading: 'Security',
      body: [
        'Exchanges with the website are encrypted (HTTPS), access to the data is limited to those who need it, and passwords are never stored in plain text.',
      ],
    },
  ],
});
