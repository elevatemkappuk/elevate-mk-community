# Community Events Technical Guide

Status: **Phase 2.6B Community discovery implemented in source; automated and
browser verification deferred to Phase 9 hardening.**

## Purpose and scope

This guide documents how the Angular Community web portal will consume the authoritative Django Events domain during Phase 2 Event Content & Discovery. It is application-specific; the API repository remains authoritative for domain models, API contracts, authentication, authorization and media policy.

Phase 2.6B includes authenticated Community discovery, homepage Next Event integration, server-backed search/filtering/pagination and accessible Event cards. Full Event content pages, sharing, calendar actions, participation, ticketing and Featured Events are deferred. The supplied screenshots are provisional visual references only.

## Current implementation status

Implemented/source-inspected:

- Angular standalone application with Angular Router and SCSS.
- Django session authentication, CSRF bootstrap and `withCredentials` requests.
- Authenticated route guard, account shell, header, loading/error/empty states and responsive patterns.
- Existing Community profile, feed, directory and connection API clients.
- `/community/events` discovery route with Upcoming, Ongoing and Past views, query-string filters, pagination and loading/empty/error states.
- Reusable Event cards and a homepage Next Event card using the authoritative `next_event=true` API query. Event detail links currently land on an explicit Phase 2.7 placeholder; no detail content is implemented.
- Authentication-epoch checks prevent late Event responses from repopulating state after logout or authorization loss.

Implemented by the API (Community UI does not yet consume it):

- Read-only `GET /api/v1/community/events/` and
  `GET /api/v1/community/events/{event_public_id}/`.
- Source-inspected `GET /api/v1/community/events/?next_event=true` and validated list
  discovery filters with lifecycle classification.
- Anonymous public projections and active-member members-only projections. The
  current projection is limited to `public_id`, `slug`, `name`,
  `short_description`, `description_html`, `start_at`, `end_at`, `timezone`,
  `format`, `location_name`, `venue`, `category`, `status`, and the
  date-derived `lifecycle`.
- Backend publication, archive, invitation-only and membership filtering.
- Eligible anonymous promotional previews, API-streamed media, opaque
  Speaker/Sponsor UUID routes, and authorization-aware calendar export.

Phase 2.6A Community security foundation is implemented/source-inspected:
authentication invalidation prevents stale `/community/me/` responses from
restoring cleared identity, and the HTTP boundary validates exact origin and
API-path descendants before attaching cookies or CSRF headers. Tests were
added but not executed.

Deferred or not yet implemented:

- Full Event detail pages, sharing, calendar actions and rich media sections.
- Category, Series and status controls not exposed by the current 2.6B UI.

Implemented governance in the API but not yet consumed by Community:

- Explicit members-only promotion approval, separate promotional summary and
  asset-specific promotional cover approval.
- Positive Speaker consumer-visibility approval with backend capability checks.
- Anonymous promotional previews are an API contract only; Community does not
  yet consume them.

Phase 2.4 and 2.5 API services are source-inspected and remain unconsumed by
Community. Event detail adds explicit content sections and read-only Series,
Speaker and Sponsor routes. Related data is independently authorized; online
information is fail-closed. Community Event UI integration is not implemented.

Unverified: deployed origins, browser cookie/CSRF behavior, runtime
authorization, protected media delivery, backend Phase 2.5 checks and WCAG
acceptance.

## Application architecture and reusable infrastructure

Community uses standalone Angular components with external templates and styles. Existing reusable infrastructure includes `CommunityHeaderComponent`, account shells, profile/avatar components, select controls, notifications and established cream/black/gold styles in `src/styles.scss`.

Proposed Event feature structure:

- `community-events` route/page for discovery.
- `community-event-detail` route/page.
- Event API service and typed DTOs.
- Reusable Event card, date/location, status, media, filter and state components.

These names are proposed, not existing contracts.

## Consumer API integration

Current API namespace (not yet consumed by Community):

```text
/api/v1/community/events/
/api/v1/community/events/{event_public_id}/
```

The existing API supports anonymous public access and authenticated Community
member access without creating an anonymous Community web experience. Community
web should call the current list/detail/Next Event contract while remaining
route-guarded. The API now also exposes source-inspected Series, Speaker and
Sponsor content routes; Community does not consume them yet.

The current consumer discovery parameters are `q`, `from_date`, `to_date`,
`category`, `format`, `location`, `audience`, `series`, `status`, `lifecycle`,
`page` and `page_size`. Category accepts repeated or comma-separated positive
IDs; `lifecycle` defaults to `upcoming` and supports `ongoing`, `past` and
`all`. Unsupported parameters and invalid date ranges are rejected by the API.
Community does not yet consume these parameters. `featured` is deliberately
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

AD-01 and AD-02 are reflected in the implemented API foundation. AD-03,
AD-04 and the later consumer projections remain architecture requirements or
proposals, not implemented Community contracts. The Phase 2.1 endpoint paths
are source-inspected and runtime-unverified.

## Authentication and authorization

Community web uses the existing Django Community session and CSRF flow. Mobile JWT support is an API contract concern; Community web does not store JWTs. Django remains authoritative for active membership, Event eligibility, publication, audience, related objects and media.

Invalid or revoked credentials must return an authentication failure and must not silently become anonymous in the same request. Mixed session/bearer credential behavior requires an explicit conflict policy before implementation.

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

Event detail pages may contain authorized descriptions, dates, location, Series, Speakers, Sponsors, Agenda, media and approved online information. Empty or unauthorized sections are omitted.

Existing S3 storage and CRM upload workflows remain unchanged. Consumer media requires a separate audience-aware backend policy. Protected media should use backend-controlled delivery, private/no-store behavior and current authorization on each request. Public caching is a future optimization subject to invalidation/revalidation evidence; it is not currently verified.

Use explicit loading, empty, error, retry and authorization-loss states. Protected state must be invalidated on logout, membership loss and authorization failure. Browser sharing uses the canonical HTTPS Event URL. Calendar export must be generated from authorized authoritative dates and must not contain protected meeting links.

## Routes, sharing and accessibility

Implemented authenticated routes are `/community/events` and `/community/events/:eventId`; the latter is an explicit Phase 2.7 placeholder, not a detail implementation. Authentication return handling must accept only known internal Event routes and must never become an open redirect. Native link handling belongs to Mobile; Community is the browser fallback.

New and modified web functionality targets WCAG 2.2 AA: semantic headings, keyboard access, visible focus, accessible names, status text not relying on color, responsive layouts, text resizing, reduced motion, labels, error announcements and first-invalid/focus behavior where applicable.

## Testing and validation strategy

Phase 2.6B adds API query, route and component regression coverage. Automated suites and browser/UAT execution are deferred to final hardening under project policy; added tests are not executed in this stage.

## Roadmap and dependencies

2.0C documentation foundation is complete before implementation. Proposed order: 2.1 consumer API; 2.2 content governance; 2.3 discovery/CRM controls; 2.4 content services; 2.5 media/utilities; 2.6A Community security foundation; 2.6B Community discovery; 2.7 Community content; 2.8 Mobile foundation; 2.9 Mobile discovery; 2.10 Mobile content; 2.11 cross-platform accessibility; 2.12 hardening; 2.13 staging/release.

Content governance and authorization must precede discovery surfaces that depend on them.

## Deferred functionality

Featured Events, Saved Events, Event Participation, registration, ticketing, payments, waiting lists, invitation-only consumer access, attendance, QR check-in, smart links, recommendations, reminders, offline access, calendar subscriptions, staff previews, Public website integration, SEO/sitemaps, calendar-based discovery and networking are deferred.

## References

- API [EVENTS.md](../../elevate-mk-api/docs/EVENTS.md), [AUTHENTICATION.md](../../elevate-mk-api/docs/AUTHENTICATION.md), [AUTHORIZATION.md](../../elevate-mk-api/docs/AUTHORIZATION.md), [MEDIA_DELIVERY.md](../../elevate-mk-api/docs/MEDIA_DELIVERY.md)
- Community [account-lifecycle.md](account-lifecycle.md), [deployment.md](deployment.md), [community-business-overview.md](community-business-overview.md)
- Source: `src/app/app.routes.ts`, `src/app/api/community-auth.service.ts`, `src/app/core/http/community-http.interceptors.ts`
