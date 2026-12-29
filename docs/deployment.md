# Community frontend deployment and operations

This document covers operational concerns for the member-facing Angular
Community application: local development, API configuration, production
builds, CI validation and coordination with the shared Django API.

It is not a general architecture document. Deployment-provider settings that
are not represented in this repository remain operational configuration.

## Runtime relationship

```text
Community Angular frontend
          |
          | HTTPS API requests
          v
Shared Elevate MK Django API
```

Community is a separate frontend application and does not contain its own
backend. It uses the shared Elevate MK API for data, authentication and
account lifecycle operations.

Authentication uses Django sessions/cookies. Credentialed requests are
required, unsafe requests are CSRF protected, and JWT access tokens are not
used.

## API configuration

The Community deployment variable is:

```text
API_BASE_URL
```

It is build-time configuration, not a member-facing setting or a secret. The
value must be an absolute `http` or `https` URL with a path ending in
`/api/v1`.

Example only:

```text
API_BASE_URL=https://api.example.org/api/v1
```

The repository does not establish `api.example.org` as a live production
hostname. Do not include an endpoint suffix such as `/community/profile/` in
`API_BASE_URL`.

## Environment generation

[`scripts/write-environment.mjs`](../scripts/write-environment.mjs) reads
`API_BASE_URL` when invoked as a deployment script. It trims the value,
removes trailing slashes, validates the absolute HTTP(S) `/api/v1` invariant,
and writes `src/environments/environment.ts`.

The Railway build script is:

```text
npm run build:railway
```

It runs the environment writer and then performs an Angular production build.
If `API_BASE_URL` is missing or invalid, the writer fails with a non-zero exit
status instead of generating an ambiguous API configuration.

The checked-in development environment points to the local API at
`http://localhost:8000/api/v1`. Angular development serving is explicitly
configured for port `4201`.

## Railway production serving

Railway must use the repository's production commands rather than the local
development `npm start` command. The checked-in `railway.json` configures:

```text
Build command: npm run build:railway
Start command: npm run start:railway
```

`build:railway` writes the build-time API environment and creates the Angular
production output once. `start:railway` uses the small Node launcher in
`scripts/start-railway.mjs` to serve
`dist/elevate-mk-community/browser` with the lightweight `serve` static server,
enables SPA fallback with `-s`, binds to `0.0.0.0`, and uses Railway's
`PORT` value. It falls back to port `8080` when `PORT` is not set, which is the
expected staging port.

The repository selects the `RAILPACK` builder and pins Node.js to `22.14.0`
through both `package.json` and `.node-version`. Set
`RAILPACK_NO_SPA=1` in the Railway service variables so Railpack does not
replace the explicit Node static server with its Angular static-site output
assumption. The explicit `start:railway` command remains authoritative and
serves the built `browser` directory.

Railway should provide `API_BASE_URL` as an absolute HTTP(S) URL ending in
`/api/v1`; `PORT` is supplied by Railway (with `8080` as the local/staging
fallback). No API, session, CSRF or Angular route behavior changes are needed.
Refreshing routes such as `/community`, `/community/community` and
`/community/connect` is handled by the static server's SPA fallback.

## Configuration tests

Run:

```text
npm run test:config
```

This executes [`scripts/write-environment.test.mjs`](../scripts/write-environment.test.mjs),
which protects deployment-critical API URL generation by checking valid URL
normalization/generation and rejection of non-HTTP(S) or non-`/api/v1`
configuration.

## Local development

From the Community repository:

```text
npm ci
npm start
```

The development server runs on configured port `4201`.

Other repository scripts are:

```text
npm run test:config
npm test -- --watch=false
npm run build
npm run build:railway
```

The local development build uses `environment.development.ts`; the normal
`build` script uses the production configuration and checked-in
`environment.ts` unless a deployment environment writer has generated it.

## Node and npm baseline

The current tooling baseline is:

- Node `22.14.0` for Railway and Node `22.12.0` in GitHub Actions;
- npm `10.9.0`, declared by `package.json`;
- `package-lock.json` lockfile version 3;
- `npm ci` for deterministic CI installation.

This is a recorded runtime discrepancy: GitHub Actions currently uses Node
`22.12.0`, while `package.json`, `.node-version` and Railway use Node
`22.14.0`. No runtime configuration is changed by this documentation update.
The discrepancy should be resolved through a separately approved runtime
change; until then local and CI runtime parity is not established.

The manifest and lockfile must remain synchronized. `npm ci` intentionally
rejects dependency drift rather than silently rewriting the lockfile.

## GitHub frontend validation

[`frontend-validation.yml`](../.github/workflows/frontend-validation.yml)
runs for pull requests targeting `staging` or `master`, and pushes to
`staging` or `master`.

The sequence is:

1. install dependencies with `npm ci`;
2. run `npm run test:config`;
3. run the complete Community unit suite with `npm test -- --watch=false`;
4. run the production Angular build with `npm run build`.

The complete suite is used because it is currently small and fast enough that
a selected short suite is unnecessary. Test counts are not a permanent
guarantee.

## Testing and regression acceptance

Community unit tests use the Angular `@angular/build:unit-test` builder
configured in [`angular.json`](../angular.json) and resolved as
`@angular/build` `21.2.24` in [`package-lock.json`](../package-lock.json). That
installed builder currently runs Vitest with `isolate: false` (verified in the
lockfile-resolved installed executor source), so specs in a worker must not
rely on a fresh module environment between files. Recheck this implementation
detail after Angular or Vitest upgrades.
Vitest module mocks and cached imports can outlive an individual test. Keep
module mocks deliberate and stable, restore or clear spies and mock state in
hooks, and do not depend on changing an imported module's implementation
between tests. Prefer configuring the existing Angular injectable services
through `TestBed` providers when a test needs a replaceable API or state
boundary; introduce a test adapter only where it reflects a real application
boundary and provides a clear isolation benefit.

The existing injectable API-service setup and `HttpTestingController` cleanup
are illustrated in [`community-auth.service.spec.ts`](../src/app/api/community-auth.service.spec.ts).

Tests must be deterministic and own the state they change. Await promises and
observable completion explicitly; use controlled deferred promises or
framework-supported async utilities instead of arbitrary sleeps or elapsed
time assumptions. Where cancellation or overlapping requests exist, verify
cleanup and that stale responses cannot change current state. Clean up
subscriptions, timers, DOM fixtures, spies, global overrides, and mutable
storage/state after each test. Do not leave work running after a test completes.

Assertions must demonstrate the behavior and failure mode under test. Avoid
assertions that merely confirm a mock was called when the returned state,
visible result, request, or error can be checked. Exercise both successful and
relevant rejected/error paths. Do not skip failing tests or suppress genuine
errors to conceal regressions. Every asynchronous operation must be awaited,
returned, or intentionally handled; a passing run must have no unhandled
promise rejections.

For validation, start with the affected spec or narrow test selection, then
run related specs and the complete suite when the change touches shared state,
authentication, routing, API integration, or several components. The standard
CI command remains the full suite. Record implementation status separately
from focused local validation, related/full local validation, and CI status.
Only a successful applicable workflow run against the candidate commit is
GitHub CI acceptance; local success alone is not CI acceptance.

The current GitHub workflow runs configuration tests, all Angular unit tests
and a production build. There is no Community E2E workflow, so browser behavior
and deployed-site behavior are not verified by this CI gate.

## Current CI limitations

Community currently has no Playwright/browser E2E suite and no Community
post-deployment staging E2E workflow. This repository also does not record a
verified stable Community staging deployment target.

The current CI gate validates configuration, unit behavior and production
compilation, but not deployed browser behavior. Browser E2E and a safe
staging target are future operational hardening work.

## Production build

Run:

```text
npm run build
```

The Angular production build provides TypeScript compilation, Angular template
compilation, optimized bundle generation and configured bundle/style budget
checks.

The current known non-blocking warnings are:

```text
initial bundle: approximately 599.12 kB against the 512 kB warning budget
src/app/community-home/community-home-page.component.scss
approximately 9.02 kB against the 8.50 kB anyComponentStyle warning budget
```

They do not fail the build and should not be hidden by changing the budgets
without a separate decision.

## Phase 3G.3 validation record

The Community full regression and security-hardening pass completed locally on
15 December 2026. Application and spec TypeScript compilation passed,
`npm ls --depth=0` reported a consistent installed dependency tree, and the
production build succeeded with only the non-blocking budget warnings listed
above. The final Angular/Vitest run passed **41 test files and 265 tests**.

The initial test run exposed stale test fixtures and assertions following the
implemented My Events navigation, authentication-epoch invalidation, current
status copy and protected action contracts. The corrections were limited to
test setup/assertions; no production business or authorization behavior was
weakened. The first in-sandbox test attempt also hit Windows `spawn EPERM`
while esbuild created its worker; the same complete suite passed in the
approved elevated local execution environment.

The independent OWASP source review completed for this pass. It confirmed the
central 401 session invalidation remediation and left a low-severity,
non-blocking recommendation to narrow external URL host/HTTPS policy by field.
Backend authorization and API-side projection controls were outside this
frontend review. Browser/runtime verification, deployed-origin cookie
behavior, protected media delivery, and dependency vulnerability scanning
remain operational or Phase 9 acceptance activities and are not represented
as passed by this record.

## Phase 3H final local hardening record — 18 December 2026

The final Community Angular regression command was
`npx ng test --no-watch --no-progress`: 43 spec files and 300 tests passed,
with zero failures and zero skips, in 8.40 seconds. Application/specification
TypeScript checks and `npx ng build --configuration production` passed. The
build retains the documented non-blocking initial-bundle and stylesheet budget
warnings. API and CRM final evidence is recorded in their repository-owned
Phase 3H documents; the combined local result is 3,796 passed tests.

This evidence does not establish production deployment acceptance. Browser/E2E
and UAT, deployed-origin session/CSRF behavior, production shared cache and
throttle configuration, gateway protection, HSTS, notification worker/provider
verification, Windows-specific execution limits and exhaustive load testing
remain release requirements. No dependency, production-data or deployment
change is implied.

## Session and cookie deployment considerations

Because Community uses Django session authentication, the frontend and API
must be configured as one deployment topology. Verify credentialed requests,
CORS, CSRF trusted origins, secure cookies and `SameSite` behavior together.
The API also needs the correct Community frontend URL for generated
activation and password-reset links.

The Community Railway build must set `API_BASE_URL` to the dedicated API host:

```text
Staging:    https://community-api.staging.elevatemk.org/api/v1
Production: https://community-api.elevatemk.org/api/v1
```

The local development environment continues to use
`http://localhost:8000/api/v1`.

The verified API settings are:

```text
CORS_ALLOWED_ORIGINS
CORS_ALLOW_CREDENTIALS
CSRF_TRUSTED_ORIGINS
SESSION_COOKIE_SAMESITE
CSRF_COOKIE_SAMESITE
SESSION_COOKIE_SECURE
CSRF_COOKIE_SECURE
COMMUNITY_FRONTEND_URL
```

In the API settings, secure session and CSRF cookies are derived from
production debug state, while the `SameSite` values can be configured through
their named environment settings. `COMMUNITY_FRONTEND_URL` is backend
configuration and must be a frontend base URL, not an activation route.

## Cross-site cookie risk

If Community and the API use unrelated Railway-generated domains, browser
privacy controls may treat the API session cookie as third-party or otherwise
cross-site state. This is particularly relevant to Safari/iOS and
increasingly relevant to other browsers.

For the current cross-site arrangement, `SameSite=None; Secure` is necessary
where configured, but it does not guarantee that every browser will permit
third-party cookie behavior.

## Preferred domain topology

The preferred long-term topology is an architectural recommendation, not a
claim about current deployment:

```text
https://community.elevatemk.org
https://community-api.elevatemk.org
```

Using a dedicated Community API hostname keeps its browser session and CSRF
cookies isolated from the CRM API hostname while retaining the shared Django
backend. The staging equivalent is
`community-api.staging.elevatemk.org`.

The repositories do not establish the frontend names as currently live.
Configure the actual frontend values operationally and list the exact
Community origin in the API CORS and CSRF settings.

## CSRF deployment behavior

The frontend obtains CSRF state from `GET /api/v1/auth/csrf/`, keeps the
current token in frontend memory, sends `X-CSRFToken` on unsafe requests and
sends API requests with credentials. It does not depend on reading the
API-origin CSRF cookie. Login and activation refresh CSRF state after Django
rotates it during authentication.

## Deployment checklist

- [ ] API is deployed and reachable from the intended Community origin.
- [ ] `API_BASE_URL` is an absolute HTTP(S) `/api/v1` URL.
- [ ] The Community origin is in API `CORS_ALLOWED_ORIGINS`.
- [ ] The Community origin is in API `CSRF_TRUSTED_ORIGINS`.
- [ ] Secure cookie and `SameSite` settings are appropriate for HTTPS.
- [ ] API `COMMUNITY_FRONTEND_URL` points to the Community base origin for
      activation and password-reset links.
- [ ] The backend background worker is available for lifecycle jobs.
- [ ] The production Angular build succeeds.
- [ ] GitHub Frontend Validation is green.
- [ ] Login and session restoration work after refresh.
- [ ] An authenticated write works.
- [ ] Logout returns the member to the public flow.
- [ ] An activation URL reaches the intended Community route.
- [ ] A password-reset URL reaches the intended Community route.

## Browser smoke tests

Until Community browser E2E exists, exercise the deployed application
manually in Chrome and, where available, Safari. Include iPhone Safari and
Android Chrome checks for mobile behavior.

Core authenticated flow:

```text
login
  → Community me/session restoration
  → refresh
  → authenticated write
  → logout
  → login again
```

Also verify activation reaches `/activate/:invitationId/:token` and
password reset reaches `/reset-password/:uid/:token`.

## Background worker dependency

Community account lifecycle features depend on backend processing for
transactional email and marketing/profile synchronization jobs. The verified
backend worker command is:

```text
python manage.py process_background_jobs --watch
```

This runs in the API/backend deployment, not in the Angular Community
service.

## Dependency audit

Dependency review may be run with:

```text
npm audit
```

At the latest CI setup checkpoint the Community repository reported zero known
audit vulnerabilities. This is a point-in-time observation, and `npm audit`
is not currently a blocking GitHub workflow step.

## Railway

The Community frontend is intended to be deployed independently from the
separate API Railway service/application deployment. `API_BASE_URL` connects
the frontend build configuration to that API.

Repository configuration does not establish Railway service IDs, project IDs,
environment names, deployment commands or a stable Community domain. Those
values are configured operationally in Railway and should not be inferred
from this document.

## Secrets

`API_BASE_URL` is configuration, not a secret. The Angular frontend must not
receive backend secrets such as Django `SECRET_KEY`, database credentials,
Brevo API keys or provider credentials.

## Troubleshooting

### `npm ci` reports a package/lock mismatch

Synchronize `package-lock.json` using npm `10.9.0`. Do not replace `npm ci`
with `npm install` in CI merely to bypass lockfile drift.

### API URL configuration fails

Verify that `API_BASE_URL` is an absolute HTTP(S) URL ending in `/api/v1`.

### Login succeeds but the session is not retained

Inspect credentialed requests, CORS, secure cookies, `SameSite` behavior,
cookie domain/topology and the exact frontend/API origins.

### An unsafe request receives a CSRF failure

Inspect CSRF bootstrap, the in-memory `X-CSRFToken` header, credentials,
`CSRF_TRUSTED_ORIGINS` and cookie settings.

### Activation or reset links point to the wrong frontend

Inspect the API's `COMMUNITY_FRONTEND_URL` value. It should contain only the
Community frontend base URL, without a route, fragment or inline comment.

## Phase 3G.4 cross-application acceptance — 2026-12-15

Community validation after the HTTPS-only external-navigation correction
passed 41 test files and 267 tests, application/specification TypeScript
checks, and the production Angular build. The build retains existing
non-blocking budget warnings (initial bundle and the Community Home stylesheet).
`npm audit --json` reported zero known vulnerabilities.

The Community client uses the backend's session, CSRF, Membership, ownership,
eligibility, ticket-validity, and available-action decisions. Authenticated
staging/browser verification remains required for session cookies, owner-scoped
unpublished Events, QR/PDF delivery, and ticket resend behavior. API-side
authorization and dependency scanning are recorded in the API repository; the
API dependency scan remains unverified where no approved scanner was installed.
Production also requires shared throttle storage, gateway abuse protection,
HSTS, notification worker/Brevo verification, explicit feature-flag approval,
and ReportLab/branding asset verification. AUTH-001 remains an accepted risk;
Django Admin is unchanged.

## Out of scope

This document does not define deployment for Profile Photo storage,
Directory, QR functionality, Community Playwright, Community staging E2E,
speculative CDN/object storage or future deployment providers.

## Phase 5D staging remediation (2026-12-29)

The staging Community build was corrected to use the dedicated authenticated
API base `https://crm-api.staging.elevatemk.org/api/v1`. The previous
Community-API hostname caused protected profile-photo requests to target the
wrong runtime origin. Profile photos continue to use the API delivery route,
with credentials supplied by the existing interceptor, Blob URLs revoked on
replacement/destruction, initials fallback, and no direct storage URL exposure.
