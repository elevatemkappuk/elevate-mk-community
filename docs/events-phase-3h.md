# Events Phase 3H - Community Attendee Discovery

Status: **API Phase 3H.5 and Community Event-detail preview/page implemented at
source level.** The API contract in
[EVENTS_PHASE_3H](../../elevate-mk-api/docs/EVENTS_PHASE_3H.md) is authoritative.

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
the dedicated attendance-visibility API. The UI keeps directory visibility
independent, does not calculate per-Event effective visibility, and leaves
per-Event preference controls and later attendee-discovery hardening outside
this milestone. Phase 3F personal
participation and ticket behavior remains unchanged. Mobile, check-in and
verified attendance remain outside scope. AUTH-001 remains an accepted risk
and Django Admin remains unchanged. Automated tests and browser/UAT
verification remain deferred.
