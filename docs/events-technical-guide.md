# Community Events Technical Guide

Phase 3H development and technical hardening are complete locally: attendee
preview/page, search and pagination, global and per-Event visibility controls,
and dedicated attendance throttling are implemented. The final Community run
passed 300/300 tests across 43 spec files with zero failures/skips; TypeScript
checks and the production build passed. This is not production deployment
acceptance; browser/UAT and environment-specific release gates remain.

Phase 3H attendee-discovery requirements and the Community boundary are
documented in [events-phase-3h.md](events-phase-3h.md). The API remains
authoritative; its Phase 3H.5 attendee preview and attendee-list endpoints,
the Event-detail preview and the dedicated attendee page are implemented at
source level. Search and pagination are implemented on the dedicated attendee
page through the server-side API contract; the frontend does not filter
attendee identities locally. The My Profile privacy experience also exposes
the global attendance preference through the dedicated API endpoints. The
Event-detail participation section also exposes the nullable per-Event
preference for owned native participation; browser acceptance remains deferred.

Following API Decision 51, new Community profiles are attendance-visible by
default. The UI continues to render only API-authorized projections: confirmed
counts remain visible when discovery is enabled even if no attendee identities
are disclosed, and the frontend does not infer visibility locally. Following
Decision 52, attendee preview and list responses also provide
`community_confirmed_count`; the UI displays that backend-authoritative value
as the Community member count and keeps the privacy-filtered profile count
separate. Search and pagination do not recalculate the Community count.

Decision 53 separates attendance preference throttling from the older marketing
preference scope: GET requests share `community_attendance_read` at `60/minute`
and PATCH requests share `community_attendance_write` at `30/hour`. The
backend remains authoritative for 429 and `Retry-After`; the profile editor
loads attendance independently, preserves unrelated profile access and drafts,
and offers an explicit retry without an automatic loop.

Status: **Phase 3F.13–3F.16 Community participation and ticketing implemented
in source; selected local evidence is recorded below. Automated suites,
browser/UAT and independent security acceptance remain Phase 9 gates.**

## Purpose and scope

This guide documents how the Angular Community web portal will consume the authoritative Django Events domain during Phase 2 Event Content & Discovery. It is application-specific; the API repository remains authoritative for domain models, API contracts, authentication, authorization and media policy.

Phase 2.6B delivered authenticated discovery and Next Event. Phase 2.7 adds Event content pages, related resources, sharing and calendar download. Phase 3F.13–3F.16 add Event-detail participation reads and Join, My Events, current-ticket detail, secure QR/PDF retrieval, self-service resend, cancellation, rejoin and reconfirmation against the UUID-based API contract. The approved Phase 3F requirements are recorded in [events-phase-3f.md](events-phase-3f.md). Subscriptions, offline media and Featured Events remain deferred. The supplied screenshots are provisional visual references only.

## Phase 3F Community participation and ticketing

The implemented personal routes use Event `public_id` UUIDs and Community
session authentication:

```text
GET/POST /api/v1/community/events/{public_id}/participation/
POST     /api/v1/community/events/{public_id}/participation/cancel/
POST     /api/v1/community/events/{public_id}/participation/rejoin/
POST     /api/v1/community/events/{public_id}/participation/reconfirm/
GET      /api/v1/community/my-events/?category=upcoming|past|cancelled
GET      /api/v1/community/events/{public_id}/ticket/
GET      /api/v1/community/events/{public_id}/ticket/qr/
GET      /api/v1/community/events/{public_id}/ticket/download/
POST     /api/v1/community/events/{public_id}/ticket/resend/
```

The API derives Person identity from the authenticated User, scopes every
projection and mutation to the owner, and enforces active account,
Membership, non-archived Person and effective ticket rules. Community does
not expose internal IDs, capacity counts, credentials, QR payloads or PDF
contents in application storage. Staff-created native registrations are
included; Eventbrite and external participation are excluded. Effective
status, availability, reconfirmation versions, classification and actions
remain backend-authoritative.

The UI provides one-click Join, Upcoming/Past/Cancelled My Events views,
ticket QR/PDF/resend actions, and cancellation, rejoin and reconfirmation
flows. QR/PDF object URLs are temporary and cleared on navigation or access
loss. Notification messages describe queued/requested delivery, never
delivery completion. Native Join/Rejoin and notification delivery remain
controlled by the API feature flags; no flag was activated for this release.

## Phase 3F acceptance evidence and remaining gates

Manual verification identified and source corrections addressed the paused
wording, Community button styling, effective ticket labels, Event-cancellation
precedence, Staff-registration rejoin, PDF alignment import and My Events
Cancelled empty-current-ticket failure. CRM review and ticket lifecycle
corrections are documented in the API/CRM guides. These are corrected findings,
not a blanket manual pass; only explicitly successful retests are accepted.
Automated tests were added but not executed. Phase 9 still requires full
regression/browser/UAT, PostgreSQL concurrency and rollback checks, independent
OWASP review, complete auth/CSRF/owner/feature-flag/media/resend verification,
and any outstanding TypeScript, Angular and Django system checks. AUTH-001 is
an approved Accepted Risk, not a Phase 9 remediation item; its
privileged-workflow consequences and unchanged Django Admin boundary remain
documented. Generated sample PDFs and temporary diagnostics are not release
artifacts.

## Current implementation status

Implemented/source-inspected:

- Angular standalone application with Angular Router and SCSS.
- Django session authentication, CSRF bootstrap and `withCredentials` requests.
- Authenticated route guard, account shell, header, loading/error/empty states and responsive patterns.
- Existing Community profile, feed, directory and connection API clients.
- `/community/events` discovery route with Upcoming, Ongoing and Past views, query-string filters, pagination and loading/empty/error states.
- Reusable Event cards and a homepage Next Event card using the authoritative `next_event=true` API query.
- Authentication-epoch checks prevent late Event responses from repopulating state after logout or authorization loss.
- `/community/events/:eventId` detail pages consume the authorized Event detail projection, including independently optional media, speakers, sponsors, agenda, venue, Series and online sections.
- `/community/event-series/:resourceId`, `/community/speakers/:resourceId` and `/community/sponsors/:resourceId` consume independent UUID-based consumer resource contracts and show only eligible related Events.
- Calendar download uses the authenticated `.ics` endpoint; sharing uses a local UUID-based canonical Community URL with clipboard/native-share fallback.

Consumed from the API by Community:

- Read-only Event list/detail, Event Series, Speaker and Sponsor projections.
- Protected media preview and authenticated `.ics` calendar endpoints.
- Source-inspected `GET /api/v1/community/events/?next_event=true` and validated list
  discovery filters with lifecycle classification.
- Anonymous public projections and active-member members-only projections. The
  current projection is limited to `public_id`, `slug`, `name`,
  `short_description`, `description_html`, `start_at`, `end_at`, `timezone`,
  `format`, `location_name`, `venue`, `category`, `status`, and the
  date-derived `lifecycle`.
- Backend publication, archive, invitation-only and membership filtering.
- API-defined anonymous promotional previews, API-streamed media, opaque
  Speaker/Sponsor UUID routes, and authorization-aware calendar export. The
  Community detail page treats an unexpected promotional-only response as a
  safe contract error and never renders it as full authenticated content.

Phase 2.6A Community security foundation is implemented/source-inspected:
authentication invalidation prevents stale `/community/me/` responses from
restoring cleared identity, and the HTTP boundary validates exact origin and
API-path descendants before attaching cookies or CSRF headers. Tests were
added but not executed.

Deferred or not yet implemented:

- Category, Series and status controls not exposed by the current 2.6B UI.
- Online joining remains fail-closed because the current backend projection returns `online: null`; calendar subscriptions and offline media remain deferred.

Implemented governance in the API but not yet consumed by Community:

- Explicit members-only promotion approval, separate promotional summary and
  asset-specific promotional cover approval.
- Positive Speaker consumer-visibility approval with backend capability checks.
- Anonymous promotional previews are an API contract only; Community does not
  yet consume them.

Event detail adds explicit content sections and read-only Series, Speaker and
Sponsor routes. Related data is independently authorized; online information is
fail-closed. On 11 December 2026, the connected API database was verified with
`events.0020_speaker_public_id` and `sponsors.0009_sponsor_public_id` applied;
3 Speaker rows and 2 Sponsor rows had valid, non-null, distinct UUIDs. A
published Event detail request returned HTTP 200 after the migration update.
The available published data did not contain an eligible consumer-visible
Speaker or eligible published Sponsor recognition, so populated Speaker and
Sponsor response projections were not runtime-verified. Browser delivery
remains unverified.

Unverified: deployed origins, browser cookie/CSRF behavior, runtime
authorization, protected media delivery, backend Phase 2.5 checks and WCAG
acceptance.

## Application architecture and reusable infrastructure

Community uses standalone Angular components with external templates and styles. Existing reusable infrastructure includes `CommunityHeaderComponent`, account shells, profile/avatar components, select controls, notifications and established cream/black/gold styles in `src/styles.scss`.

Implemented Event feature structure:

- `community-events` route/page for discovery.
- `community-event-detail` route/page.
- Event API service and typed DTOs.
- Reusable Event card, date/location, status, media, filter and state components.


## Consumer API integration

Current API namespace consumed by Community:

```text
/api/v1/community/events/
/api/v1/community/events/{event_public_id}/
```

The existing API supports anonymous public access and authenticated Community
member access. Community web remains route-guarded and consumes the current
list/detail/Next Event, related-resource, media and calendar contracts.

The current consumer discovery parameters are `q`, `from_date`, `to_date`,
`category`, `format`, `location`, `audience`, `series`, `status`, `lifecycle`,
`page` and `page_size`. Category accepts repeated or comma-separated positive
IDs; `lifecycle` defaults to `upcoming` and supports `ongoing`, `past` and
`all`. Unsupported parameters and invalid date ranges are rejected by the API.
Community consumes the basic search, date, format, location, audience,
lifecycle and pagination parameters. It does not expose category, Series,
status or page-size controls in this stage. `featured` is deliberately
excluded because Featured Events are deferred. CRM query parameters belong to
the separate authenticated CRM directory contract documented by the API Events
guide.

Consumer projections must be explicit allowlists and must not reuse CRM serializers directly. UUID `public_id` values are stable identifiers; optional slugs are presentation aliases only.

## Confirmed architecture decisions

- **AD-01:** shared consumer APIs support Community sessions, Mobile JWTs and anonymous guest access; Django remains authoritative.
- **AD-02:** stable resource identifiers use existing UUIDs with optional readable slugs; CRM numeric routes remain unchanged.
- **AD-03:** one canonical HTTPS URL supports Community browser fallback and future native Mobile deep linking; marketing smart links are deferred.
- **AD-04:** consumer media extends existing S3 infrastructure with audience-aware backend authorization and conservative protected delivery.
- **AD-05:** Mobile receives a reusable, brand-aligned foundation before Event UI implementation.

AD-01 through AD-04 are reflected in the API contracts and Community source
integration; canonical-origin consistency and protected-media browser delivery
remain runtime-unverified. The Phase 2.1 endpoint paths
are source-inspected and runtime-unverified.

## Authentication and authorization

Community web uses the existing Django Community session and CSRF flow. Mobile JWT support is an API contract concern; Community web does not store JWTs. Django remains authoritative for active membership, Event eligibility, publication, audience, related objects and media.

Invalid or revoked credentials must return an authentication failure and must not silently become anonymous in the same request. The API rejects conflicting recognized Community-session and bearer credentials; this policy is implemented in the consumer authentication boundary.

SEC-001 is source-remediated by the authentication epoch boundary. Tests cover
delayed success, delayed failure and logout invalidation; runtime/browser
verification remains outstanding.

SEC-002 is source-remediated by normalized origin comparison and API path
boundary validation. Tests cover valid descendants, similar prefixes,
unrelated origins, scheme/port mismatch and protocol-relative URLs; runtime
browser verification remains outstanding.

## Discovery and Next Event

Upcoming is the ordinary default discovery view. Ongoing and past Events remain available according to the API contract. Search, counts, filters and pagination must be calculated only from authorized consumer-visible data.

Next Event is consumed by the Community homepage through the authoritative query.
`GET /api/v1/community/events/?next_event=true` returns a normal one-item
paginated result for the earliest audience-authorized future Event with
`status=SCHEDULED`, ordered by start time and stable public ID. An empty result
means the homepage section is omitted. It is request-time derived and is not a
staff designation or stored field. Community must not derive it by filtering a
partial client list; the homepage card uses the backend result directly.

## Details, media, state and utilities

Event detail pages may contain authorized descriptions, dates, location, Series, Speakers, Sponsors, Agenda and media. Online joining information is currently fail-closed and returned as unavailable; no joining credentials or instructions are shown. Empty or unauthorized sections are omitted.

Existing S3 storage and CRM upload workflows remain unchanged. Consumer media requires a separate audience-aware backend policy. Protected media should use backend-controlled delivery, private/no-store behavior and current authorization on each request. Public caching is a future optimization subject to invalidation/revalidation evidence; it is not currently verified.

Use explicit loading, empty, error, retry and authorization-loss states. Event detail distinguishes server failures (HTTP 5xx), unavailable resources (for example HTTP 404), and authorization failures (HTTP 401/403); a server failure must not be described as an account restriction. Protected state must be invalidated on logout, membership loss and authorization failure. Browser sharing uses the canonical HTTPS Event URL. Calendar export must be generated from authorized authoritative dates and must not contain protected meeting links.

## Routes, sharing and accessibility

Implemented authenticated routes are `/community/events`, `/community/events/:eventId`, `/community/event-series/:resourceId`, `/community/speakers/:resourceId` and `/community/sponsors/:resourceId`. Authentication return handling accepts only internal Community paths and rejects open redirects. Native link handling belongs to Mobile; Community is the browser fallback.

New and modified web functionality targets WCAG 2.2 AA: semantic headings, keyboard access, visible focus, accessible names, status text not relying on color, responsive layouts, text resizing, reduced motion, labels, error announcements and first-invalid/focus behavior where applicable.

## Testing and validation strategy

### Phase 3G.3 frontend hardening

The completed local Community hardening pass recorded 41 passing test files
and 265 passing tests after test-fixture corrections for the current router,
authentication-epoch, My Events and ticket-action contracts. TypeScript
application/spec compilation and the production build also passed. The build
retains documented non-blocking bundle/style budget warnings. This evidence
does not substitute for browser/UAT, deployed session-cookie verification,
staging checks, or backend authorization acceptance. The independent OWASP
source review resolved the Community session-expiry finding; it recorded only
a low-severity, non-blocking recommendation for field-specific external URL
host/HTTPS validation.

Phases 2.6B and 2.7 add API query, route, authentication-guard and Event-detail
error-classification regression coverage. Automated suites and browser/UAT
execution are deferred to final hardening under project policy; added tests are
not executed in this stage.

## Phase 2.7 acceptance gaps

- Community routes are authenticated and the full-detail client rejects a
  promotional-only response rather than silently downgrading or exposing
  restricted fields. Promotional rendering remains a Mobile/Public Website
  concern.
- The API now exposes its configured HTTPS `canonical_url`; Community accepts
  only that URL and does not generate a host-based fallback. Deployment origin
  parity remains runtime-unverified.
- Related-resource component coverage, populated eligible Speaker/Sponsor
  projection checks, browser authorization, protected-media delivery, calendar
  download behavior, accessibility/UAT and automated regression execution are
  outstanding.

Visual refinement and supplied mockup alignment remain Phase 2.11 work. Browser,
authenticated runtime, storage/media, calendar and final regression verification
remain Phase 2.12 hardening requirements.

## Roadmap and dependencies

2.0C documentation foundation is complete before implementation. Proposed order: 2.1 consumer API; 2.2 content governance; 2.3 discovery/CRM controls; 2.4 content services; 2.5 media/utilities; 2.6A Community security foundation; 2.6B Community discovery; 2.7 Community content; 2.8 Mobile foundation; 2.9 Mobile discovery; 2.10 Mobile content; 2.11 cross-platform accessibility; 2.12 hardening; 2.13 staging/release.

Content governance and authorization must precede discovery surfaces that depend on them.

## Deferred functionality

Featured Events, Saved Events, Event Participation, registration, ticketing, payments, waiting lists, invitation-only consumer access, attendance, QR check-in, smart links, recommendations, reminders, offline access, calendar subscriptions, staff previews, Public website integration, SEO/sitemaps, calendar-based discovery and networking are deferred.

## References

- API [EVENTS.md](../../elevate-mk-api/docs/EVENTS.md), [AUTHENTICATION.md](../../elevate-mk-api/docs/AUTHENTICATION.md), [AUTHORIZATION.md](../../elevate-mk-api/docs/AUTHORIZATION.md), [MEDIA_DELIVERY.md](../../elevate-mk-api/docs/MEDIA_DELIVERY.md)
- Community [account-lifecycle.md](account-lifecycle.md), [deployment.md](deployment.md), [community-business-overview.md](community-business-overview.md)
- Source: `src/app/app.routes.ts`, `src/app/api/community-auth.service.ts`, `src/app/core/http/community-http.interceptors.ts`
