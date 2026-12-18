# Events Phase 3H - Community Attendee Discovery

Status: **Phase 3H Community development and technical hardening complete.**
The API contract in
[EVENTS_PHASE_3H](../../elevate-mk-api/docs/EVENTS_PHASE_3H.md) is authoritative.

The Event-detail preview, dedicated attendee page, server-side search and
pagination, global and per-Event attendance visibility controls, and
independent attendance-preference throttling are implemented. Manual functional
acceptance for this checkpoint was reported successful. Automated tests were
added but not executed under the repository's pre-Phase-9 testing policy;
browser/UAT, independent security and concurrency acceptance remain deferred.

## Approved member experience

Active Community members may view attendee discovery without registering for
the Event. Event detail will display the backend-authoritative Community member
count and a preview of visible attendee avatars. A dedicated attendee
page will provide alphabetical, paginated search by permitted name, job title
and company fields.

The Community UI must use Event `public_id` UUIDs and Community-session-only
authentication. It must never use or expose internal numeric identifiers,
contact details, ticket credentials or CRM metadata.

## Privacy behavior

An identity is shown only when both directory visibility and attendance
visibility are enabled, the member's global/per-Event preferences permit it,
and no CRM Admin restriction applies. The API exposes
`community_confirmed_count`, independent of individual consent, directory
visibility and administrative restrictions, for confirmed native/Staff
participation belonging to currently eligible Community members. The
compatibility `confirmed_count` retains its original operational meaning. The
UI never calculates either count from returned profile arrays.

Staff-created native registrations follow the same privacy rules; eligible
non-members may contribute to counts while remaining anonymous.

Pending reconfirmations, cancelled/expired registrations, external/Eventbrite
participation and cancelled Events are excluded. Past Events remain available
without implying verified physical attendance.

Attendance visibility is enabled by default for new Community profiles.
Explicit opt-outs remain hidden, while ambiguous legacy false values are
preserved until their provenance can be established safely. Event discovery is enabled by default, and native registration being disabled
does not remove otherwise eligible attendee discovery. No independent feature
flag is planned.

## Final development and hardening evidence — 2026-12-18

The final Community regression run used `npx ng test --no-watch --no-progress`
and passed 300/300 tests across 43 spec files, with zero failures and zero
skips, in 8.40 seconds. Application/specification TypeScript checks, the
production build and `git diff --check` passed. The final cross-repository
local result was API 2,261, CRM 1,235 and Community 300 tests passed (3,796
total).

PostgreSQL concurrency/rollback verification and the independent security
assessment/re-review were completed in the API repository. Community stale
preference state, protected-state clearing, search response ordering and
throttle error handling are included in the final implementation evidence.
Existing non-blocking initial-bundle and stylesheet warnings remain. Formal
browser/E2E and UAT, environment-specific deployment acceptance, production
cache/throttle/CSRF configuration, gateway, HSTS and notification-worker/
provider verification remain release gates. Windows execution limitations and
the absence of exhaustive load testing also remain recorded. No production
acceptance is implied.

## UI and security boundaries

The frontend must consume backend projections for counts, visible profiles,
search results, pagination and authorization outcomes. It must not reproduce
eligibility or privacy rules locally. Protected responses must use the API's
private/no-store and throttled session boundary. Late responses must not
repopulate data after logout or loss of Community eligibility.

The Community Event-detail preview and dedicated attendee page consume the
API preview/list projections and display only backend-authorized fields,
including the Community member count and the separate visible-profile count.
The dedicated attendee page uses the server-side `q`, `page` and `page_size`
contract for trimmed, case-insensitive search across permitted name, job title
and company fields. Search is limited to 100 characters, resets pagination,
and preserves the Community count independently of filtered visible profiles.
Members can manage their global attendance preference from My Profile through
the dedicated attendance-visibility API. Members with an owned native
participation can also manage the nullable per-Event preference from the
Event-detail participation section. The UI keeps directory visibility
independent, consumes the backend effective-visibility projection, and does
not disclose administrative restrictions. Later attendee-discovery hardening
remains outside this milestone. Phase 3F personal
participation and ticket behavior remains unchanged. Mobile, check-in and
verified attendance remain outside scope. AUTH-001 remains an accepted risk
and Django Admin remains unchanged. Automated tests and browser/UAT
verification remain deferred.

Attendance preference GET requests use the shared API read throttle
(`60/minute`), while PATCH requests use the independent shared write throttle
(`30/hour`). Both global and per-Event endpoints share their corresponding
budget and authenticated members are throttled independently. The UI keeps
attendance loading separate from profile data, displays `Retry-After` feedback
for HTTP 429 responses, and never retries automatically. Local recovery is to
wait for the indicated period or evict only the matching development throttle
key; do not flush shared cache or alter production limits.
