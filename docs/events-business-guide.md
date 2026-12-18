# Community Events Business Guide

Status: **Approved business baseline; Community Phase 2.7 content experience is
source implemented. The connected API migration state and a read-only Event
detail probe were verified on 11 December 2026; final hardening remains
outstanding.**

## Purpose

Event Content & Discovery will help eligible people find authoritative Elevate MK Events through the Community web portal and Mobile application. The Community web portal remains authenticated. Mobile guests may discover public content without signing in.

## Who can use Events

- Mobile guests can currently discover published public Events only. Promoted
  members-only previews are governed by the API but are not exposed yet.
- Active members can access authorized Event discovery and content through the
  Phase 2.4 API projection; unavailable sections are omitted.

Phase 2.1 provides the shared read-only API foundation. Guests receive
published public Events and active members may also receive published
members-only Events. Promotional previews remain later-stage governance work.

Phase 2.2 adds the backend governance needed for a future promotional preview:
staff approval, a separate promotional summary and an explicitly approved
cover asset. Approval does not make a members-only Event public and does not
make promotional previews available in the Community experience yet.
- Community web users must authenticate before using the portal.
- Staff access does not automatically make someone eligible for member content.
- Invitation-only consumer access is deferred.
- Unpublished Events are hidden.
- Access must be rechecked when membership ends or is revoked.

## Homepage and Next Event

Community web and Mobile retain a prominent Event integration when eligible
content exists. The approved Next Event rule is the earliest eligible
future Event: published, upcoming, audience-authorized, not cancelled, not
postponed, not archived and not invitation-only. No staff member selects it
manually, and it is not a Featured Event. The API now has the source-inspected
request-time `/api/v1/community/events/?next_event=true` query; it is not a stored field,
and Community consumes it for the homepage card.

If no eligible Next Event exists, the homepage Event area is omitted. Featured Events are deferred and must not be confused with Next Event or promotional visibility.

## Discovery lifecycle

- Upcoming Events are the default discovery view and are ordered chronologically.
- Ongoing Events are classified from authoritative dates and times.
- Past published Events remain discoverable when otherwise eligible and are ordered newest first.
- Published cancelled and postponed Events remain visible with clear status indicators, but are not Next Event candidates.
- An unconfirmed rescheduled date must not be presented as confirmed.

## Search and filtering

Keyword, date, format, location and audience controls are available in the
Community discovery UI. Results,
counts, filter options and pagination must be based only on content that the
current audience may see. Internal tags and restricted Event information must
not become discoverable through search.

## Event details

An Event may include its title, cover, dates, description, format, safe location, Series, Speakers, Sponsors, Agenda and media. Online joining information is currently unavailable by design; no joining credentials or instructions are shown. Empty or unauthorized sections are omitted.

Speakers and Sponsors are shown only through approved professional or recognition information. Agenda content comes from the authoritative published programme. Venue details respect privacy and location restrictions. If the service fails while loading details, the Community explains that the service is temporarily unavailable; it does not present a server failure as an account access restriction.

## Audience and promotional previews

Public published Events may expose approved public content. Private members-only Events are hidden from guests. A member-only Event may be explicitly promoted to guests with only:

- Title.
- Date and time.
- Approved cover image.
- Promotional summary.
- Approved categories.
- General location.
- Membership requirement.

Promotional previews never include the restricted description, exact venue/address, Speakers, Sponsors, Agenda, restricted galleries, online joining information or internal details.

## Media and online information

Event media inherits the Event’s audience restriction and may be more restricted. Protected media is checked by the backend each time it is requested. Public caching is subject to future verification. Online joining is currently fail-closed because the API returns no authorized joining information; no credentials or joining instructions are shown.

## Sharing and calendars

Sharing uses a UUID-based Community Event link and does not grant access; canonical-origin consistency remains runtime-unverified. Community web authentication may be required, and Mobile will support future native deep linking. Calendar export includes authorized dates, times, timezone, description, location and optional canonical URL, but no joining credentials. It does not register, save or otherwise associate the person with the Event.

## Privacy and current limitations

The API is authoritative for publication, membership and audience access. The
Public website is outside scope. Community discovery and homepage integration
are implemented in source. The connected API database now contains the
Speaker and Sponsor public UUIDs required by Event detail and related-resource
contracts; populated eligible Speaker/Sponsor projections still require
representative published data for runtime verification. Browser verification
remains outstanding. Visual refinement and mockup alignment remain planned for
Phase 2.11; final authenticated runtime and regression verification remain
Phase 2.12 hardening requirements. Native Mobile deep links remain outside scope. The current Event
list contract does not provide cover-media references, so list cards normally
use a branded fallback and do not fetch detail data per card. Detail pages
consume authorized media preview URLs when returned.

Viewing, sharing or calendaring an Event does not register a person. Saved
Events, payments and networking remain deferred. The Community Event detail
now shows the backend-authoritative attendee preview and links to the
dedicated attendee page when discovery is enabled. Search and pagination
controls are implemented on the dedicated page, and members can manage their
global attendance visibility from My Profile. Per-Event attendance preferences
are available from the Event-detail participation section. Phase 3F
participation and ticketing are
implemented in source and remain subject to the acceptance gates below.

## Future functionality

Featured Events, Saved Events, payments/refunds, waiting lists, invitation-only access, attendance/QR check-in, marketing attribution, recommendations, reminders, offline content, calendar subscriptions, staff previews, Public website integration, SEO/sitemaps, calendar-based discovery and networking are recorded in [events-future-enhancements.md](events-future-enhancements.md). Their documentation is not implementation authorization.

## Phase 3F member participation and ticketing

Phase 3F Community participation is implemented in source: eligible members
can Join, Cancel, Rejoin and Reconfirm through the authenticated Community
experience; My Events provides Upcoming, Past and Cancelled views; and the
current ticket experience provides effective status, QR display, branded PDF
download and self-service resend. Staff-created native registrations are
included, while Eventbrite and external participation remain excluded.

Availability, eligibility, lifecycle classification and permitted actions are
backend-authoritative. Native Join/Rejoin and notification delivery remain
controlled by API feature flags; queued notification work is not proof of
email delivery. ReportLab PDF generation and API-owned branding are described
in the API Events documentation. No feature flag was activated for this
release.

Manual verification found and source corrections addressed Community status
labels, cancellation precedence, paused wording, Staff-created rejoin, PDF
rendering and the Cancelled My Events empty-ticket failure. These are recorded
as corrected findings rather than a blanket manual pass. Automated tests were
added but not executed. Phase 9 requires full regression/browser/UAT,
PostgreSQL concurrency and rollback verification, independent security review,
outstanding build/system checks, and explicit retest of any scenario not
recorded as successful. AUTH-001 and the documented Django Admin governance
limitation remain outside this phase.
