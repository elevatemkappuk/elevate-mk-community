# Community Events Phase 3F Contract

Status: **Approved requirements / proposed API contract / not implemented.**
The API repository's [Phase 3F architecture document](../../elevate-mk-api/docs/EVENTS_PHASE_3F.md)
is authoritative for domain, authorization, lifecycle, ticket, notification
and transaction behavior.

Phase 3F adds no implementation in this repository yet. The future Community
surface is limited to authenticated web-session participation and current free
ticket access. Mobile participation, check-in, transfers, guest tickets,
payments, waiting lists and external-registration conversion are excluded.

Personal participation, My Events, QR, PDF and resend endpoints are
Community-session-only. Existing discovery remains the separate
anonymous/Community-session/Mobile-JWT read boundary. CRM remains
staff-session-only.

## Planned member experience

- Event detail exposes Join only when the API returns `can_join`.
- My Events contains Upcoming, Past and Cancelled native participation.
- Staff-created native registrations appear in the same workspace.
- Pending reconfirmation offers Reconfirm and permitted Cancel.
- Expired reconfirmation offers Rejoin only when the API authorizes it.
- Current QR/PDF/resend actions disappear after Event end or ticket invalidation.
- External-registration Events remain informational.

The frontend must use API action projections rather than infer eligibility from
visibility, membership labels or feature flags. Existing auth-epoch and
late-response protections must invalidate protected state when access is lost.

## Proposed API shape

```text
GET/POST /api/v1/community/events/{event_id}/participation/
POST     /api/v1/community/events/{event_id}/participation/cancel/
POST     /api/v1/community/events/{event_id}/participation/rejoin/
POST     /api/v1/community/events/{event_id}/participation/reconfirm/
GET      /api/v1/community/my-events/
GET      /api/v1/community/events/{event_id}/ticket/
GET      /api/v1/community/events/{event_id}/ticket/qr/
GET      /api/v1/community/events/{event_id}/ticket/download/
POST     /api/v1/community/events/{event_id}/ticket/resend/
```

Responses provide explicit no-participation, `can_join`, Event lifecycle, safe
participation state, registration availability, reconfirmation deadline,
effective ticket validity and backend-authorized actions. They do not expose
capacity counts, attendee identities, CRM metadata, internal numeric IDs,
credentials or ticket history.

Tests, browser verification and UAT remain deferred to Phase 9 — Final
Hardening.
