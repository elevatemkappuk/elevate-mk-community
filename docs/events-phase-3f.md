# Community Events Phase 3F Contract

The subsequent approved attendee-discovery scope is documented in
[events-phase-3h.md](events-phase-3h.md). It does not change the Phase 3F
personal participation or ticket contract.

Status: **Approved requirements / Community Phase 3F.16 UI implemented in source; runtime acceptance unverified.**
The API repository's [Phase 3F architecture document](../../elevate-mk-api/docs/EVENTS_PHASE_3F.md)
is authoritative for domain, authorization, lifecycle, ticket, notification
and transaction behavior.

Phase 3F.13 implements Event-detail participation reads and one-click Join,
Phase 3F.14 implements the authenticated My Events workspace, and Phase 3F.15
implements the authenticated current-ticket detail, QR, PDF and resend UI in
this repository. The future Community
surface is limited to authenticated web-session participation and current free
ticket access. Mobile participation, check-in, transfers, guest tickets,
payments, waiting lists and external-registration conversion are excluded.

Personal participation, My Events, QR, PDF and resend endpoints are
Community-session-only. Existing discovery remains the separate
anonymous/Community-session/Mobile-JWT read boundary. CRM remains
staff-session-only.

## Planned member experience

- Event detail retrieves participation using the Event `public_id` UUID and
  exposes Join only when the API returns `actions.can_join`.
- Join is a one-click Community-session mutation. Duplicate submissions are
  prevented and Going appears only after the authoritative POST response.
- Existing participation, ticket status and reconfirmation deadlines remain
  visible when native registration is disabled. External-registration Events
  remain informational.
- My Events uses server-side `upcoming`, `past` and `cancelled` categories and
  pagination. It renders only the backend projection, including Staff-created
  native registrations, ticket state and permitted actions; it does not
  reproduce eligibility or lifecycle rules in the frontend.
- Ticket detail uses the current-ticket metadata projection and authenticated
  binary QR/PDF requests. QR and PDF object URLs are temporary and revoked;
  resend feedback reports that delivery was requested, never that it was
  delivered. Invalid or pending-reconfirmation tickets have no credential
  actions.
- My Events contains Upcoming, Past and Cancelled native participation.
- Staff-created native registrations appear in the same workspace.
- Pending reconfirmation offers Reconfirm and permitted Cancel.
- Expired reconfirmation offers Rejoin only when the API authorizes it.
- Current QR/PDF/resend actions disappear after Event end or ticket invalidation.
- External-registration Events remain informational.

## Phase 3F.16 lifecycle actions

Event detail, My Events and current ticket detail consume the backend action
projection for Cancel, Rejoin and Reconfirm. Cancellation requires explicit
confirmation and explains ticket invalidation and capacity release. Rejoin and
Reconfirm submit only when their backend action is true; Reconfirm submits the
authoritative nullable `participation.reconfirmation_version` and never derives
a version locally. Stale participation and expired reconfirmation responses
are shown as reviewable errors and are never retried automatically.

Successful mutations replace local state with the authoritative response. Ticket
detail reloads ticket metadata and QR state after a mutation, revoking temporary
object URLs when protected state changes. Auth-epoch, request-sequence and
Event public UUID checks prevent late responses from repopulating another
Event's data. Lifecycle regression tests were added but remain unexecuted until
Phase 9 — Final Hardening.

The frontend must use API action projections rather than infer eligibility from
visibility, membership labels or feature flags. Existing auth-epoch and
late-response protections must invalidate protected state when access is lost.

## Proposed API shape

```text
GET/POST /api/v1/community/events/{public_id}/participation/
POST     /api/v1/community/events/{public_id}/participation/cancel/
POST     /api/v1/community/events/{public_id}/participation/rejoin/
POST     /api/v1/community/events/{public_id}/participation/reconfirm/
GET      /api/v1/community/my-events/
GET      /api/v1/community/events/{public_id}/ticket/
GET      /api/v1/community/events/{public_id}/ticket/qr/
GET      /api/v1/community/events/{public_id}/ticket/download/
POST     /api/v1/community/events/{public_id}/ticket/resend/
```

Responses provide explicit no-participation, `can_join`, Event lifecycle, safe
participation state, registration availability, reconfirmation deadline,
effective ticket validity and backend-authorized actions. They do not expose
capacity counts, attendee identities, CRM metadata, internal numeric IDs,
credentials or ticket history.

Tests, browser verification and UAT remain deferred to Phase 9 — Final
Hardening.
