# Massage by Stefania Ben — site

Public site and booking front end of a massage studio in Bordeaux:
catalogue, online booking, client area and studio administration. French
only. The data and every rule (prices, free times, readiness to book, roles)
live in the Booking API ([Massage-backend](https://github.com/OlehDribko/Massage-backend));
this app renders them and never decides them.

- Next.js **16.2.6** (App Router, JavaScript, webpack in dev) — this version
  differs from older Next.js; read `node_modules/next/dist/docs/` before
  changing framework code (see `AGENTS.md`).
- React 19, Tailwind CSS v4, Firebase Auth (web SDK, loaded after hydration).
- Tests: `node --test` (unit, no extra packages) and Playwright (browser).

## Quick start (fresh clone)

Requirements: **Node.js 24** (`.nvmrc`; CI uses 24, Next 16 needs ≥ 20.9,
`npm test` needs ≥ 22 for glob patterns) and npm 11.

```bash
cd my-app
npm ci
cp .env.example .env.local   # then fill in, see « Environment »
npm run dev                  # http://localhost:3000
```

Without any variable the site still runs: the catalogue says it is
unavailable and sign-in is switched off cleanly. To see real data, point
`NEXT_PUBLIC_API_BASE_URL` at a Booking API — either staging (with the
staging Firebase web app values) or a local backend (« Local backend »
below).

## Checks

The same commands run in CI (`.github/workflows/ci.yml` at the repository
root, on pull requests to `develop` and `main`, Node 24):

| Command                               | What                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `npm run lint`                        | ESLint (next/core-web-vitals + Prettier compat)                            |
| `npx prettier . --check`              | Formatting                                                                 |
| `npm test`                            | Unit tests, `tests/**/*.test.mjs` (`node --test`, no network)              |
| `npm run build`                       | Production build                                                           |
| `npm run test:e2e`                    | Browser tests against an isolated local stack (local only, see below)      |
| `npm run i18n:catalog`                | Catalogue texts of the API changed since their translation (see Languages) |
| `npm run contract:check -- <openapi>` | Backend OpenAPI vs the snapshot the site was checked against               |

## Structure

| What                                                        | Where                                         |
| ----------------------------------------------------------- | --------------------------------------------- |
| Routes (each page renders its own `<Header>`)               | `src/app/`                                    |
| Page sections, layout (header, footer, mobile menu)         | `src/components/sections/`, `…/layout/`       |
| Booking UI: catalogue, time picker, booking panel, bookings | `src/components/booking/`                     |
| Sign-in panels, `AuthProvider` / `useAuth`, account shell   | `src/components/auth/`                        |
| Admin UI (calendar, day, hours, gift card requests)         | `src/components/admin/`                       |
| Shared UI primitives                                        | `src/components/ui/`                          |
| API client, response contract, server diagnostics           | `src/lib/api/`, `src/lib/auth/session.js`     |
| Session owner (Firebase + profile sync), Firebase adapter   | `src/lib/auth/controller.js`, `…/firebase.js` |
| Booking logic: catalogue, slots, panel decisions, labels    | `src/lib/booking/`                            |
| Public configuration (Firebase web app, API URL), site data | `src/config/`                                 |
| Editorial layer of the catalogue (grouping, featured)       | `src/content/services.js`                     |
| Design tokens and utilities                                 | `src/app/globals.css` (`@theme`, `@utility`)  |
| OpenAPI snapshot of the checked components                  | `contracts/openapi-subset.json`               |
| Unit tests / browser tests                                  | `tests/`, `e2e/`                              |

Logic that decides something (session states, catalogue, slots, booking
transitions, labels, contract checks) is in plain modules with relative
imports under `src/lib/`, so `node --test` runs it without Next.js. React
components only wire it up.

New page: export `metadata = pageMetadata({ title, description, path })`
and add the path to `INDEXABLE_ROUTES` if it should be in the sitemap.

## Environment

`NEXT_PUBLIC_*` values are public (inlined into the browser bundle); none is
a secret. `APP_ENV` and `SITE_INDEXABLE` are server-only. All are read at
build time for static pages: change one → rebuild. Template with comments:
`.env.example`. Nothing depends on the hosting platform (no `VERCEL_*`).

| Variable                                                                    | Purpose                                                                                                                       |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`                                                  | Booking API origin of the same environment. HTTPS only, except `http://localhost` in `next dev`                               |
| `NEXT_PUBLIC_FIREBASE_API_KEY` / `_AUTH_DOMAIN` / `_PROJECT_ID` / `_APP_ID` | Firebase web app (staging ≠ production project). While one is missing, sign-in is off                                         |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`                                   | Local runs and browser tests only (`127.0.0.1:9099`); ignored outside `next dev` and local hosts                              |
| `NEXT_PUBLIC_SITE_URL`                                                      | Public domain: the one source of canonical, hreflang, og:url, sitemap, robots and JSON-LD URLs. Platform hosts are refused    |
| `APP_ENV`                                                                   | `production` \| `staging` \| `preview` \| `development` (default)                                                             |
| `SITE_INDEXABLE`                                                            | `true` allows indexing — only with `APP_ENV=production` and a valid `NEXT_PUBLIC_SITE_URL`. Otherwise noindex + empty sitemap |
| `NEXT_PUBLIC_PLANITY_BOOKING_URL`                                           | Secondary link to the studio's Planity profile (footer)                                                                       |

### Indexing, per environment

| Environment              | `APP_ENV`    | `NEXT_PUBLIC_SITE_URL` | `SITE_INDEXABLE` | Result                                  |
| ------------------------ | ------------ | ---------------------- | ---------------- | --------------------------------------- |
| Local                    | (unset)      | (unset)                | (unset)          | noindex, no canonical                   |
| Preview / branch deploys | `preview`    | domain or unset        | (unset)          | noindex; canonical to the domain if set |
| Staging                  | `staging`    | unset                  | (unset)          | noindex                                 |
| Production before launch | `production` | domain                 | (unset)          | noindex, canonical + hreflang ready     |
| Production after launch  | `production` | domain                 | `true`           | indexable, sitemap.xml filled           |

Rules: `src/config/site.js` (`resolveSiteConfig`), tests in
`tests/seo/site-config.test.mjs`. Non-indexable builds also send
`X-Robots-Tag: noindex` on every file (llms.txt, images).

### Caching and headers

- Home and `/reserver` are static pages refreshed in the background every
  120 s (ISR, `export const revalidate`). The public catalogue fetch is
  cached as long, tagged `catalog` (`src/lib/booking/loadCatalog.js`).
  Slots, sessions and bookings are never cached; the backend checks price
  and slot at booking. If the API is down when a page is regenerated, the
  last good page stays (`keepLastGoodPage`); a build with the API down
  ships the page with its « unavailable » notice for 120 s.
- Security headers for every response come from `next.config.mjs`
  (`src/config/security.js`): nosniff, Referrer-Policy, X-Frame-Options,
  Permissions-Policy and a Content-Security-Policy in **Report-Only** mode.

The API must allow this site's origin (`FRONTEND_URL` / `CORS_ALLOWED_ORIGINS`
on the backend), and the domain must be in Firebase → Authentication →
Authorized domains.

## Backend contract

Contract: `Massage-backend/docs/openapi.json` (OpenAPI 3.1 generated from the
backend code; its CI fails when the file and the code disagree) and the
prose docs next to it: `booking.md`, `auth-and-profiles.md`,
`notifications.md`, `frontend-handoff.md`.

**Runtime checks.** `src/lib/api/contract.js` checks the fields the site
relies on in four answers: `GET /api/services`, `GET …/availability`, the
profile (`POST /api/me/sync`, `PATCH /api/me`) and `POST /api/bookings`. A
2xx answer that misses one of them fails as `INVALID_RESPONSE` (with the
field path, never the value) instead of breaking a component later. Extra
fields are accepted.

**Drift.** `contracts/openapi-subset.json` holds those OpenAPI components as
of a given backend commit (recorded in the file).
`tests/api/contract.test.mjs` fails when a checked field is missing,
optional or typed differently there. When the backend changes:

```bash
npm run contract:check -- ../../Massage-backend/docs/openapi.json            # exit 1 + list of changed components
npm run contract:check -- ../../Massage-backend/docs/openapi.json --write    # refresh the snapshot, then npm test
```

**Failures** are told apart (`src/lib/auth/session.js`, `ApiError`):
`TIMEOUT` (15 s per call, 4 s / 2.5 s for the server-rendered catalogue),
`NETWORK_ERROR`, HTTP errors (status + documented `code`),
`INVALID_RESPONSE`, `NOT_CONFIGURED`, and a catalogue `transform` failure.
Each has a French message; 5xx and unreadable answers also show
« Référence : <X-Request-Id> » so a client report can be matched to the
backend logs.

**Server diagnostics.** A failed catalogue load writes one line to the
server log (Vercel / `next start`):

```
[api] {"operation":"catalog","kind":"timeout","method":"GET","route":"/api/services","status":0,"code":"TIMEOUT","requestId":null}
```

Method, route **template** (`/api/services/{serviceId}/availability`),
status, code and X-Request-Id only — no token, query string, body, email or
phone.

## Sign-in (Firebase Auth + booking API)

Contract: `Massage-backend/docs/auth-and-profiles.md` (section 5).

- Every visitor gets an anonymous Firebase session after the page has
  hydrated (never on the server), then `POST /api/me/sync` with
  `Authorization: Bearer <ID token>`. Tokens are never stored by the site.
- One owner of the session (`createAuthController`): React only
  subscribes, so re-renders and Strict Mode cannot start a second anonymous
  sign-in or sync; a slow answer for a previous account is dropped.
- Role and profile come only from the (checked) sync response. Hiding links
  is not access control: the backend checks every `/api/me*` and admin
  request.
- Header: the account element is in the server HTML (neutral « Espace
  personnel », same size); the last known state is applied before first
  paint (`src/lib/auth/accountHint.js`), the real label follows the Firebase
  session, the admin link the confirmed profile.

## Booking, client area, administration

Studio time zone Europe/Paris, prices in euro cents, payment on site.

| Route                                   | What                                                                                   | Access                                |
| --------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------- |
| `/reserver`                             | Single booking entry: catalogue (`GET /api/services` + `src/content/services.js`)      | public, indexed                       |
| `/reserver/[serviceId]`                 | Texts, durations, price, free times (`…/availability`), booking (`POST /api/bookings`) | public; booking needs a ready profile |
| `/compte`                               | Profile: name/phone (`PATCH /api/me`), email check/change, newsletter status           | permanent account                     |
| `/compte/reservations`, `…/[bookingId]` | Own bookings, move (`…/reschedule`), cancel (`…/cancel`), email status                 | permanent account                     |
| `/admin/…`                              | Calendar, day bookings, hours and closures, gift card requests                         | admin (checked by the API)            |
| `/marketing/confirm`, `/unsubscribe`    | Newsletter email links (paths fixed by the backend); act on click only                 | public                                |

- `/`, `/reserver`, `/reserver/[serviceId]` and `/llms.txt` are rendered on
  the server per request when the API is configured (prices and sales change
  on their own); nothing failed is cached.
- Catalogue: names, durations, prices, availability **and texts**
  (`description`, `features`) come from the API. Texts exist per duration
  (one service id per duration); cards and the step page show the texts of
  the selected duration, and where one text stands for a prestation (home
  accordion) it is the one of its shortest duration, which those links open.
  `src/content/services.js` only groups durations by stable id, sets the
  category and marks the « populaires ».
- Readiness comes from `bookingReadiness.blockers`; missing steps (sign-in,
  name and phone, email link) are done on the booking page itself and the
  chosen time is kept (`?creneau=`, `?etape=coordonnees`).
- `POST /api/bookings` sends one `Idempotency-Key` per intent (service +
  time, `src/lib/booking/flow.js`). After an unknown outcome — network
  error, timeout, 5xx, `CALENDAR_BUSY`, unreadable 2xx — « Réessayer » sends
  the same key and body, so the server answers with the same booking. A new
  time or service is a new key. Other writes are never repeated
  automatically.
- `SLOT_UNAVAILABLE` (time taken meanwhile): the message stays, the choice
  is cleared and the week is reloaded. An expired session shows « Se
  reconnecter » back to the same time.
- Booking happens only on this site. Planity is a secondary footer link.

## Languages (FR · EN · UK · RU)

French is the main language and keeps the unprefixed URLs (`/reserver`);
English, Ukrainian and Russian live under `/en/…`, `/uk/…`, `/ru/…` (same
French slugs). All four are indexed: own title/description, canonical on
the page's own language, `hreflang` for the four + `x-default` (French),
`<html lang>`, sitemap entries with alternates, JSON-LD in the page's
language (same `@id`). The administration exists in French (`/admin`) and
Ukrainian (`/uk/admin`) only.

- **Routing** — `src/proxy.js` + `src/i18n/routing.js` (tested): French
  URLs are rewritten to `app/[lang]` with `lang = fr`; `/fr/…` redirects
  (308) to the unprefixed URL; `/en/admin`, `/ru/admin` go to `/admin`. The
  header switcher opens the same page in the other language and stores the
  choice in a cookie (`site_locale`, admin: `admin_locale`); on the next
  page load of a French URL the person is sent to that language. Robots
  carry no cookie and see the language of the URL; there is no redirect
  from the browser's language.
- **Texts** — the French text is the key (gettext style):
  `t('Prendre rendez-vous')`, `t('Bonjour, {name}', { name })`, plurals
  `t('{n} horaire|{n} horaires', { n })`, markup through `rich()`
  (`<accent>…</accent>`). Constants are marked with `msg('…')` and
  translated where shown. Translations: `src/i18n/messages/{en,uk,ru}.js`,
  administration `admin.uk.js`. Client components: `useT()`, `useFormat()`,
  `Link`/`useRouter` from `@/i18n/client` (internal paths are localized);
  server components: `getT()` / `getFormat()` from `@/i18n/server` after
  `setRequestLocale(lang)` in each page and layout.
- **Adding or changing a French text** — `npm test` fails while a key has no
  translation (`tests/i18n/messages.test.mjs`);
  `node scripts/i18n-keys.mjs` lists what is missing per language.
- **Catalogue translations** (names, descriptions, features from the API,
  French only) — `src/content/i18n/serviceNames.js` (by prestation key) and
  `serviceTexts.js` (by service id), each next to the French text of the API
  it was made from. While the API text equals that source the translation is
  shown; when the backend text changes, the page shows the French text for
  that service until the translation is updated. To find what to
  re-translate: `npm run i18n:catalog` (reads `GET /api/services` of
  `NEXT_PUBLIC_API_BASE_URL`, lists every changed text with the new French
  one); update the translation **and** its `fr` source there. Prices,
  durations and availability are never translated data.
- **Stays French on purpose** — Planity reviews (original language, marked
  `lang="fr"`); the newsletter consent text, bound to the version the API
  checks (`src/config/marketing.js`): other languages show it in French
  with a translation below, marked as non-binding; emails (sent by the
  backend, French); the line « Soin offert : … » of a gift card request
  (read by the studio); names the API returns inside admin answers
  (`serviceName` of conflicts).
- **Fonts** — Montserrat has Cyrillic (loaded only when needed); Faustina
  has none, so `uk`/`ru` pages set headings in Piazzolla.

## Browser tests (Playwright)

`e2e/` covers the flows with the most value. Each test says what it runs
against:

| Test                                                                                         | Kind                                |
| -------------------------------------------------------------------------------------------- | ----------------------------------- |
| Choose a soin and its duration, pick a time, book, read it in the account (desktop + mobile) | real local API                      |
| Time taken by someone else after it was chosen: conflict message, times refreshed            | real local API                      |
| Lost answer to the booking request: retry with the same Idempotency-Key, one booking         | real API + injected network failure |
| Guest signs in on the booking page: time kept, then books                                    | real local API                      |
| Profile without phone: only that step, completed inline, then books                          | real local API                      |
| Expired session: message, « Se reconnecter » to the same time, nothing booked                | mocked 401 answer                   |
| Header account element in the server HTML, then guest / client label                         | real local API                      |

`npm run test:e2e` starts everything itself and stops it afterwards
(`playwright.config.mjs` → `e2e/stack.mjs`):

- a PostgreSQL 17 container (Docker, `127.0.0.1:55432`, removed at the end)
  with the backend's own roles and migrations — the real catalogue and the
  default weekly hours;
- the Firebase Auth Emulator (`firebase-tools@15.34.1`, project
  `demo-massage-it`, port 9099) and the Booking API (port 3101) from a local
  checkout of Massage-backend;
- this site with `next dev` on port 3100.

Test accounts, profiles and bookings are created through the emulator and
the API (`e2e/fixtures.mjs`), each test with its own accounts; times are
read from the availability API, so the tests do not depend on today's date.
Nothing is sent to staging, production, real Firebase or email.

One-time setup (Docker running, no Java needed):

```bash
git clone https://github.com/OlehDribko/Massage-backend.git ../../Massage-backend   # next to this repo, or set E2E_BACKEND_DIR
(cd ../../Massage-backend && npm ci && npm run prisma -- generate)
npx playwright install chromium
```

Run:

```bash
npm run test:e2e
E2E_BACKEND_DIR=/path/to/Massage-backend npm run test:e2e   # other backend checkout
npx playwright test --project=desktop -g "Idempotency"        # one test
```

Ports can be changed with `E2E_SITE_PORT`, `E2E_API_PORT`, `E2E_PG_PORT`;
traces and screenshots of failures go to `$TMPDIR/massage-frontend-e2e`
(`E2E_OUTPUT_DIR`), outside the project — files written inside it make the
dev server reload the page under test. Server concurrency, the outbox and
email delivery are covered by the backend's own tests, not here.

## Local backend (manual runs)

The stack of the browser tests can also serve `npm run dev`:

```bash
E2E_BACKEND_DIR=../../Massage-backend node e2e/stack.mjs   # Ctrl-C stops and removes it
```

with `.env.local` = the values of `firebaseEnv` in `playwright.config.mjs`
(API `http://127.0.0.1:3101`, emulator `127.0.0.1:9099`, project
`demo-massage-it`) and `CORS_ALLOWED_ORIGINS` including
`http://localhost:3000` (`E2E_SITE_PORT=3000` before starting the stack).

## Known limitations

- Browser tests are not in CI yet: they need a checkout of the backend
  repository (a cross-repository token in CI) and Docker. They run locally
  in about a minute.
- The admin role cannot be set through the API (owner command only), so
  admin screens have unit tests of their logic but no browser test.
- No TypeScript: critical boundaries are covered by runtime checks against
  the OpenAPI snapshot and by unit tests; there is no typecheck step.
- Prices, free times and readiness are always decided by the server; the
  site shows the server's answer after every write.
- Production needs `NEXT_PUBLIC_SITE_URL`, `APP_ENV=production` and the
  production Firebase / API values before release; `SITE_INDEXABLE=true`
  only at launch.
