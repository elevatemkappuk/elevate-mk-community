# Community Events Business Guide

Status: **Approved business baseline; API Phase 2.1/2.2 foundations are
implemented, while Community Event discovery and screens remain Proposed.**

## Purpose

Event Content & Discovery will help eligible people find authoritative Elevate MK Events through the Community web portal and Mobile application. The Community web portal remains authenticated. Mobile guests may discover public content without signing in.

## Who can use Events

- Mobile guests can currently discover published public Events only. Promoted
  members-only previews are governed by the API but are not exposed yet.
- Active members can access authorized full permitted Event content through the
  Phase 2.4 API projection; Community Event pages remain unimplemented.

Phase 2.1 provides the shared read-only API foundation. At this stage guests
receive published public Events and active members may also receive published
members-only Events. Promotional previews, Event screens and Next Event
homepage integration remain later-stage work.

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

Community web and Mobile are proposed to include a prominent Event area when
eligible content exists. The approved Next Event rule is the earliest eligible
future Event: published, upcoming, audience-authorized, not cancelled, not
postponed, not archived and not invitation-only. No staff member selects it
manually, and it is not a Featured Event. The API now has the source-inspected
request-time `/api/v1/community/events/?next_event=true` query; it is not a stored field,
and Community does not consume it.

If no eligible Next Event exists, the homepage Event area is omitted. Featured Events are deferred and must not be confused with Next Event or promotional visibility.

## Discovery lifecycle

- Upcoming Events are the default discovery view and are ordered chronologically.
- Ongoing Events are classified from authoritative dates and times.
- Past published Events remain discoverable when otherwise eligible and are ordered newest first.
- Published cancelled and postponed Events remain visible with clear status indicators, but are not Next Event candidates.
- An unconfirmed rescheduled date must not be presented as confirmed.

## Search and filtering

Keyword, category, date, format, location, audience, Series, lifecycle and
status filters are now source-inspected in the API consumer list. Community
does not yet provide a discovery UI or consume those parameters. Results,
counts, filter options and pagination must be based only on content that the
current audience may see. Internal tags and restricted Event information must
not become discoverable through search.

## Event details

An Event may include its title, cover, dates, description, format, safe location, Series, Speakers, Sponsors, Agenda, media and approved online information. Empty or unauthorized sections are omitted.

Speakers and Sponsors are shown only through approved professional or recognition information. Agenda content comes from the authoritative published programme. Venue details respect privacy and location restrictions.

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

Event media inherits the Event’s audience restriction and may be more restricted. Protected media is checked by the backend each time it is requested. Public caching is subject to future verification. Online joining information is protected by default and is never included in promotional previews.

## Sharing and calendars

Sharing uses a stable HTTPS Event link. A link does not grant access. Community web authentication may be required, and Mobile will support future native deep linking. Adding an Event to a personal calendar exports authorized dates, times and timezone information only. It does not register, save or otherwise associate the person with the Event.

## Privacy and current limitations

The API is authoritative for publication, membership and audience access. The
Public website is outside scope. The consumer Event list, detail and Next
Event API contracts are source-inspected in the current API worktree, but
Community Event pages, consumer query UI, Next Event homepage integration,
media, native deep links and calendar actions are not yet implemented or
verified.

Viewing, sharing or calendaring an Event does not register a person. Saved Events, Going controls, attendee lists/counts, participation, ticketing, payments and networking are deferred.

## Future functionality

Featured Events, Saved Events, Event Participation, ticketing, payments/refunds, waiting lists, invitation-only access, attendance/QR check-in, marketing attribution, recommendations, reminders, offline content, calendar subscriptions, staff previews, Public website integration, SEO/sitemaps, calendar-based discovery and networking are recorded in [events-future-enhancements.md](events-future-enhancements.md). Their documentation is not implementation authorization.
