# Community Events Future Enhancements

Status: **Deferred register. Inclusion does not authorize implementation.**

Each entry records the previously agreed requirement, objective, proposed functionality, expected benefit, dependencies, architectural and privacy safeguards, status, indicative placement and outstanding decisions. Any item without a separate business decision still requires future requirements and security review.

Each item below requires fresh requirements, architecture, privacy/security review and explicit stage authorization.

## Functional gap assessment checkpoint

Assessment status: **Completed read-only assessment; no implementation
authorization.** Current Event discovery, detail content, related Speaker,
Sponsor and Series projections, media, calendar download, sharing and the
request-time Next Event selection are implemented/source-inspected. Next Event
selects the earliest eligible published upcoming Event, subject to audience
authorization and lifecycle rules, and excludes cancelled and postponed
Events.

The following remain partial or unverified: limited Event integration in the
Community landing experience; guest/Mobile/Public-site promotional preview
delivery; runtime authenticated Event-detail and related-resource verification;
protected-media and canonical-origin runtime verification; and deployment or
migration parity checks. Community does not currently provide consumer
Participation, Saved Events, attendee visibility, ticketing, payments,
waiting lists, attendance, Event networking, reminders, messaging or
recommendations.

Promotional Event previews are a separate future audience-authorized,
sanitized representation of an Event for guests, Mobile or a Public website.
They are not Featured Events, member offers, or partner advertising. Member
offers and partner advertising require separate business, moderation, privacy,
commercial, disclosure and attribution decisions. No such functionality is
authorized by this checkpoint.

The unified Community homepage redesign and Mobile Event development are
temporarily deferred. Existing Profile, Edit Profile, Account & Preferences
and shared design-system improvements remain preserved completed work.

Outstanding Phase 2 verification includes authenticated runtime checks for
Event detail, related-resource authorization, unavailable-resource and server
failure handling, protected media cleanup, canonical sharing/origin behavior,
migration parity and final documentation consistency. Automated tests and
browser acceptance remain deferred under the project testing policy.

Proposed future placement, subject to separate approval, is: Phase 2/2.12
hardening; shared Event Participation; ticketing/payments/waiting lists;
attendance and QR check-in; communications and reminders; Event networking;
member business workflows; privacy-aware global search; and separately
governed promotional previews, member offers and partner advertising. This
sequence is planning guidance, not an approved requirement.

| ID | Enhancement | Objective and proposed functionality | Dependencies and safeguards | Status / indicative placement |
|---|---|---|---|---|
| EVT-F01 | Featured Events | Authorized staff designate multiple Events; shared designation; standard discovery inclusion; no initial manual ranking or app-specific promotion; exclude past/cancelled/postponed from upcoming Featured selections. | Staff capability, audit, API/CRM compatibility; do not confuse with Next Event or promotional previews. | Deferred; future discovery/content stage |
| EVT-F02 | Saved Events | Members save/unsave Events and see a synchronized personal list across Community and Mobile. | Member relationship model, revocation, privacy and retention; distinct from participation. | Deferred; after discovery |
| EVT-F03 | Native Event Participation | Registration/participation status and future “Going” behavior. | Event eligibility, identity, capacity, cancellation and audit. | Next major phase after Phase 2 |
| EVT-F04 | See who’s going | Authorized attendee lists, counts and connections. | Explicit consent, privacy, abuse controls and participation foundation. | Future Participation stage |
| EVT-F05 | Attendee avatars/counts | Display approved attendee identity summaries. | Privacy choices, photo authorization and cache isolation. | Future Participation stage |
| EVT-F06 | Ticketing | Tickets, inventory and ticket lifecycle. | Participation, payments, refunds, reconciliation and audit. | Subsequent Ticketing phase |
| EVT-F07 | Payments and refunds | Payment collection, refunds and financial state. | Provider, legal, finance, GDPR and operational reconciliation. | Subsequent Ticketing phase |
| EVT-F08 | Waiting lists | Capacity-aware waiting list and promotion workflow. | Ticketing/participation, fairness, notifications and audit. | Subsequent Ticketing phase |
| EVT-F09 | Invitation-only access | Consumer invitation authorization and scoped links. | Secure expiring invitations, revocation and enumeration resistance. | Future access phase |
| EVT-F10 | Attendance and QR check-in | Attendance records and check-in. | Participation/ticketing, device security, operational support and retention. | Future attendance phase |
| EVT-F11 | Marketing smart links | Branded short links, QR codes and campaign attribution. | Canonical Event URLs, consent, GDPR, retention and attribution policy. | Future Marketing & Campaign Management |
| EVT-F12 | Personalized recommendations | Recommend Events based on member interests and behavior. | Consent, profiling, explainability, minimization and opt-out. | Future recommendations phase |
| EVT-F13 | Event communications/reminders | Reminders and Event change notifications. | Consent, delivery preferences, cancellation semantics and provider controls. | Future communications phase |
| EVT-F14 | Offline Event content | Controlled offline access to selected Event content. | Encryption, revocation limits, stale-content policy and storage minimization. | Future Mobile phase |
| EVT-F15 | Calendar subscriptions | Subscriptions or synchronized calendars. | Provider integrations, revocation, privacy and update semantics. | Future calendar phase |
| EVT-F16 | Staff Event previews | Dedicated staff preview workflow. | Separate authorization, audit and content governance. | Deferred unless separately approved |
| EVT-F17 | Public website integration | Public website Event pages, SEO and sitemaps. | Public-site architecture, publication policy and canonical URL ownership. | Deferred; Public website out of scope |
| EVT-F18 | SEO and sitemaps | Search indexing and structured metadata on the Public website. | Public website integration and privacy review. | Deferred |
| EVT-F19 | Calendar-based discovery | Discovery by calendar/date-based browsing beyond standard date filters. | UX, timezone semantics, query/index design and accessibility. | Future discovery enhancement |
| EVT-F20 | Event networking | Member connections, messaging or networking around Events. | Participation, moderation, privacy, abuse prevention and notifications. | Future networking phase |

The approved Phase 2 Next Event requirement is not listed as a separately
deferred enhancement. Its request-time API contract is source-inspected in the
current API worktree, while Mobile consumption and runtime verification remain
unimplemented. Community discovery and Next Event are separate
implemented/source-inspected capabilities. It requires no staff designation or
database field.
