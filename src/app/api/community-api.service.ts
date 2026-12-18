import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, switchMap } from 'rxjs';

import { API_CONFIG } from '../core/http/api-config';
import { CommunityAuthService } from './community-auth.service';

export interface IndustryOption {
  slug: string;
  label: string;
}

export interface DirectoryTaxonomyOption {
  slug: string;
  label: string;
}

export interface DirectoryMember {
  directory_id: string;
  photo_url: string | null;
  first_name: string;
  last_name: string;
  location: string;
  professional: {
    job_title: string;
    company: string;
    industry: DirectoryTaxonomyOption | null;
  };
  skills: DirectoryTaxonomyOption[];
  interests: DirectoryTaxonomyOption[];
  relationship?: DirectoryRelationship;
}

export type DirectoryRelationshipState = 'NO_RELATIONSHIP' | 'OUTGOING_PENDING' | 'INCOMING_PENDING' | 'CONNECTED';

export interface DirectoryRelationship {
  state: DirectoryRelationshipState;
  connection_id: string | null;
  can_connect: boolean;
  can_accept: boolean;
  can_decline: boolean;
  can_remove: boolean;
}

export interface ConnectionMutationResponse {
  connection_id: string;
  member: DirectoryMember;
}

export interface DirectoryDetail {
  directory_id: string;
  photo_url: string | null;
  first_name: string;
  last_name: string;
  location: string;
  bio: string;
  professional: {
    job_title: string;
    company: string;
    industry: DirectoryTaxonomyOption | null;
    career_stage: string | null;
    linkedin_url: string;
  };
  skills: DirectoryTaxonomyOption[];
  interests: DirectoryTaxonomyOption[];
  contact: { email: string | null; mobile: string | null };
  relationship: DirectoryRelationship;
}

export interface DirectoryPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: DirectoryMember[];
}

export interface ConnectionRecord {
  connection_id: string;
  member: DirectoryMember;
}

export interface ConnectionRequestRecord {
  connection_id: string;
  state: 'INCOMING_PENDING' | 'OUTGOING_PENDING';
  requested_at: string;
  member: DirectoryMember;
}

export interface ConnectionPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type CommunityPostPurpose = 'ASK' | 'OFFER' | 'OPPORTUNITY' | 'UPDATE';
export type CommunityPostAudience = 'ELEVATE_COMMUNITY' | 'CONNECTIONS';

export interface CommunityPostAuthor {
  directory_id: string | null;
  first_name: string;
  last_name: string;
  photo_url: string | null;
  professional: { job_title: string; industry: DirectoryTaxonomyOption | null };
  location: string;
}

export interface CommunityPost {
  public_id: string;
  purpose: CommunityPostPurpose;
  headline: string;
  body: string;
  audience: CommunityPostAudience;
  author: CommunityPostAuthor;
  created_at: string;
  updated_at: string;
  edited_at: string | null;
  reply_count: number;
  is_own_post: boolean;
  capabilities: CommunityPostCapabilities;
}

export interface CommunityPostCapabilities {
  can_edit: boolean;
  can_delete: boolean;
  can_edit_purpose: boolean;
  can_edit_audience: boolean;
}

export interface CommunityPostPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: CommunityPost[];
}

export interface CommunityReplyingTo {
  reply_id: string;
  author: { directory_id: string | null; first_name: string; last_name: string } | null;
}

export interface CommunityReply {
  public_id: string;
  body: string;
  author: CommunityPostAuthor | null;
  created_at: string;
  updated_at: string;
  edited_at: string | null;
  is_own_reply: boolean;
  replying_to: CommunityReplyingTo | null;
}

export interface CommunityReplyPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: CommunityReply[];
}

export interface CommunityPostCreatePayload {
  purpose: CommunityPostPurpose;
  headline: string;
  body: string;
  audience: CommunityPostAudience;
}

export interface CommunityPostUpdatePayload {
  headline?: string;
  body?: string;
  purpose?: CommunityPostPurpose;
  audience?: CommunityPostAudience;
}

export interface CommunityReplyCreatePayload { body: string; reply_to_id?: string | null; }
export interface CommunityReportPayload { reason: 'OFF_TOPIC' | 'SPAM_OR_EXCESSIVE_PROMOTION' | 'INAPPROPRIATE_OR_ABUSIVE' | 'MISLEADING_OR_SUSPICIOUS' | 'OTHER'; details?: string; }
export interface CommunityReportAcknowledgement { report_id: string; status: 'OPEN'; }

export interface CommunityPostQuery {
  purpose?: CommunityPostPurpose;
  page?: number;
}

export interface DirectoryQuery {
  q?: string;
  industry?: string;
  skill?: string;
  interest?: string;
  page?: number;
  page_size?: number;
}

export type CommunityEventLifecycle = 'upcoming' | 'ongoing' | 'past' | 'all';
export type CommunityEventFormat = 'IN_PERSON' | 'ONLINE';
export type CommunityEventAudience = 'PUBLIC' | 'MEMBERS_ONLY';

export interface CommunityEventMedia {
  public_id: string;
  purpose: string;
  media_kind: string;
  preview_url?: string | null;
  alt_text?: string;
  title?: string;
  caption?: string;
  width?: number | null;
  height?: number | null;
}

export interface CommunityEventSpeaker { public_id: string; display_name: string; professional_headline?: string; job_title?: string; company_or_organisation?: string; biography?: string; linkedin_url?: string | null; website_url?: string | null; role?: string | null; }
export interface CommunityEventSponsor { public_id: string; display_name: string; description?: string; website_url?: string | null; linkedin_url?: string | null; recognition_order?: number | null; logo?: CommunityEventMedia | null; }
export interface CommunityEventAgendaItem { title: string; description?: string; start_at: string; speakers?: Array<{ public_id: string; display_name: string; primary_role?: string }>; }
export interface CommunityEventAgenda { items: CommunityEventAgendaItem[]; }
export interface CommunityEventVenue { name?: string; general_location?: string; address_line_1?: string; address_line_2?: string; town?: string; postcode?: string; country_code?: string; directions?: string; accessibility_information?: string; space_name?: string; }
export interface CommunityEventSeriesSummary { public_id: string; title: string; }
export interface CommunityEventDetail extends CommunityEvent { description_html?: string; speakers?: CommunityEventSpeaker[]; sponsors?: CommunityEventSponsor[]; agenda?: CommunityEventAgenda | null; venue_details?: CommunityEventVenue | null; series?: CommunityEventSeriesSummary | null; online?: { joining_url?: string; instructions?: string } | null; canonical_url?: string | null; }
export interface CommunitySeriesOccurrence { public_id: string; slug: string | null; name: string; start_at: string; end_at: string | null; timezone: string; status: string; lifecycle: string; }
export interface CommunityEventSeries { public_id: string; title: string; short_description: string; description_html: string; category: string | null; format: CommunityEventFormat; timezone: string; occurrences: CommunitySeriesOccurrence[]; }
export interface CommunitySpeakerProfile extends CommunityEventSpeaker { engagements: CommunitySeriesOccurrence[]; }
export interface CommunitySponsorProfile { public_id: string; display_name: string; description: string; website_url: string | null; linkedin_url: string | null; recognitions: Array<CommunitySeriesOccurrence & { recognition_order?: number | null }>; }

export interface CommunityEvent {
  public_id: string;
  slug: string | null;
  name: string;
  short_description?: string;
  promotional_summary?: string;
  start_at: string;
  end_at: string | null;
  timezone: string;
  format: CommunityEventFormat;
  location_name?: string;
  location?: string | null;
  venue?: string | null;
  category: string | null;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'POSTPONED';
  lifecycle: 'upcoming' | 'ongoing' | 'past';
  membership_required?: boolean;
  media?: CommunityEventMedia[];
}

export interface CommunityEventPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: CommunityEvent[];
}

export type CommunityRegistrationAvailability = 'AVAILABLE' | 'DISABLED' | 'NOT_CONFIGURED' | 'EVENT_UNAVAILABLE' | 'PAUSED' | 'NOT_OPEN' | 'CLOSED' | 'FULL';
export interface CommunityParticipationTicket { reference: string; status: string; effective_valid: boolean; }
export interface CommunityParticipationRecord {
  status: string;
  registration_lifecycle: string;
  registration_method: string;
  reconfirmation_required: boolean;
  reconfirmation_deadline: string | null;
  reconfirmation_version: number | null;
  ticket: CommunityParticipationTicket | null;
}
export interface CommunityParticipationActions {
  can_join: boolean;
  can_cancel: boolean;
  can_rejoin: boolean;
  can_reconfirm: boolean;
  can_view_ticket: boolean;
  can_download_ticket: boolean;
  can_resend: boolean;
}
export interface CommunityEventParticipation {
  event: Pick<CommunityEvent, 'public_id' | 'name' | 'start_at' | 'end_at' | 'timezone' | 'format' | 'location' | 'status' | 'lifecycle'>;
  participation_state: string;
  participation: CommunityParticipationRecord | null;
  registration: { availability: CommunityRegistrationAvailability };
  actions: CommunityParticipationActions;
}
export interface CommunityEventAttendanceVisibility {
  attendance_visible: boolean | null;
  global_attendance_visible: boolean;
  effective_attendance_visible: boolean;
}
export type CommunityMyEventsCategory = 'upcoming' | 'past' | 'cancelled';
export interface CommunityMyEventItem extends CommunityEventParticipation {
  category: CommunityMyEventsCategory;
}
export interface CommunityMyEventsPage {
  count: number;
  page: number;
  page_size: number;
  results: CommunityMyEventItem[];
}

export interface CommunityAttendee {
  directory_id: string;
  profile_url: string;
  first_name: string;
  last_name: string;
  photo_url: string | null;
  professional: {
    job_title: string;
    company: string;
  };
}

export interface CommunityEventAttendeePreview {
  discovery_enabled: boolean;
  confirmed_count: number | null;
  community_confirmed_count: number | null;
  attendees: CommunityAttendee[];
  has_more: boolean;
}

export interface CommunityEventAttendeePage {
  discovery_enabled: boolean;
  confirmed_count: number | null;
  community_confirmed_count: number | null;
  count: number;
  next: string | null;
  previous: string | null;
  results: CommunityAttendee[];
}
export interface CommunityTicketProjection {
  event: CommunityEventParticipation['event'];
  participation: Omit<CommunityParticipationRecord, 'ticket'>;
  ticket: CommunityParticipationTicket;
}
export interface CommunityTicketResendResponse { detail: string; code: 'ticket_resend_queued'; }

export interface CommunityEventQuery {
  q?: string;
  from_date?: string;
  to_date?: string;
  format?: CommunityEventFormat;
  location?: string;
  audience?: CommunityEventAudience;
  lifecycle?: CommunityEventLifecycle;
  page?: number;
  next_event?: boolean;
  category?: number[];
  series?: string;
  status?: string;
  page_size?: number;
}

@Injectable({ providedIn: 'root' })
export class CommunityApiService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private readonly auth = inject(CommunityAuthService);

  getEvents(query: CommunityEventQuery = {}): Observable<CommunityEventPage> {
    let params = new HttpParams();
    if (query.q?.trim()) params = params.set('q', query.q.trim());
    if (query.from_date) params = params.set('from_date', query.from_date);
    if (query.to_date) params = params.set('to_date', query.to_date);
    if (query.format) params = params.set('format', query.format);
    if (query.location?.trim()) params = params.set('location', query.location.trim());
    if (query.audience) params = params.set('audience', query.audience);
    if (query.lifecycle && query.lifecycle !== 'upcoming') params = params.set('lifecycle', query.lifecycle);
    if (query.page && query.page > 1) params = params.set('page', query.page);
    if (query.next_event) params = params.set('next_event', 'true');
    if (query.category?.length) params = params.set('category', query.category.join(','));
    if (query.series) params = params.set('series', query.series);
    if (query.status) params = params.set('status', query.status);
    if (query.page_size) params = params.set('page_size', query.page_size);
    return this.http.get<CommunityEventPage>(`${this.apiConfig.apiBaseUrl}/community/events/`, { params, withCredentials: true });
  }

  getEvent(publicId: string): Observable<CommunityEventDetail> { return this.http.get<CommunityEventDetail>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/`, { withCredentials: true }); }
  getEventParticipation(publicId: string): Observable<CommunityEventParticipation> {
    return this.http.get<CommunityEventParticipation>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/participation/`, { withCredentials: true });
  }
  getEventAttendanceVisibility(publicId: string): Observable<CommunityEventAttendanceVisibility> {
    return this.http.get<CommunityEventAttendanceVisibility>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/attendance-visibility/`, { withCredentials: true });
  }
  updateEventAttendanceVisibility(publicId: string, attendanceVisible: boolean | null): Observable<CommunityEventAttendanceVisibility> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.patch<CommunityEventAttendanceVisibility>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/attendance-visibility/`, { attendance_visible: attendanceVisible }, { withCredentials: true })),
    );
  }
  joinEvent(publicId: string): Observable<CommunityEventParticipation> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityEventParticipation>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/participation/`, {}, { withCredentials: true })),
    );
  }
  cancelEventParticipation(publicId: string): Observable<CommunityEventParticipation> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityEventParticipation>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/participation/cancel/`, {}, { withCredentials: true })),
    );
  }
  rejoinEventParticipation(publicId: string): Observable<CommunityEventParticipation> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityEventParticipation>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/participation/rejoin/`, {}, { withCredentials: true })),
    );
  }
  reconfirmEventParticipation(publicId: string, reconfirmationVersion: number): Observable<CommunityEventParticipation> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityEventParticipation>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/participation/reconfirm/`, { reconfirmation_version: reconfirmationVersion }, { withCredentials: true })),
    );
  }
  getMyEvents(category: CommunityMyEventsCategory = 'upcoming', page = 1, pageSize = 20): Observable<CommunityMyEventsPage> {
    const params = new HttpParams().set('category', category).set('page', page).set('page_size', pageSize);
    return this.http.get<CommunityMyEventsPage>(`${this.apiConfig.apiBaseUrl}/community/my-events/`, { params, withCredentials: true });
  }
  getEventAttendeePreview(publicId: string): Observable<CommunityEventAttendeePreview> {
    return this.http.get<CommunityEventAttendeePreview>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/attendees/preview/`, { withCredentials: true });
  }
  getEventAttendees(publicId: string, query: { q?: string; page?: number; page_size?: number } = {}): Observable<CommunityEventAttendeePage> {
    let params = new HttpParams();
    if (query.q?.trim()) params = params.set('q', query.q.trim());
    if (query.page && query.page > 1) params = params.set('page', query.page);
    if (query.page_size && query.page_size !== 20) params = params.set('page_size', query.page_size);
    return this.http.get<CommunityEventAttendeePage>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/attendees/`, { params, withCredentials: true });
  }
  getEventTicket(publicId: string): Observable<CommunityTicketProjection> {
    return this.http.get<CommunityTicketProjection>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/ticket/`, { withCredentials: true });
  }
  getEventTicketQr(publicId: string): Observable<Blob> {
    return this.http.get(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/ticket/qr/`, { withCredentials: true, responseType: 'blob' });
  }
  downloadEventTicket(publicId: string): Observable<Blob> {
    return this.http.get(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/ticket/download/`, { withCredentials: true, responseType: 'blob' });
  }
  resendEventTicket(publicId: string): Observable<CommunityTicketResendResponse> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityTicketResendResponse>(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/ticket/resend/`, {}, { withCredentials: true })),
    );
  }
  getEventSeries(publicId: string): Observable<CommunityEventSeries> { return this.http.get<CommunityEventSeries>(`${this.apiConfig.apiBaseUrl}/community/event-series/${encodeURIComponent(publicId)}/`, { withCredentials: true }); }
  getSpeaker(publicId: string): Observable<CommunitySpeakerProfile> { return this.http.get<CommunitySpeakerProfile>(`${this.apiConfig.apiBaseUrl}/community/speakers/${encodeURIComponent(publicId)}/`, { withCredentials: true }); }
  getSponsor(publicId: string): Observable<CommunitySponsorProfile> { return this.http.get<CommunitySponsorProfile>(`${this.apiConfig.apiBaseUrl}/community/sponsors/${encodeURIComponent(publicId)}/`, { withCredentials: true }); }
  downloadEventCalendar(publicId: string): Observable<Blob> { return this.http.get(`${this.apiConfig.apiBaseUrl}/community/events/${encodeURIComponent(publicId)}/calendar/`, { withCredentials: true, responseType: 'blob' }); }

  getIndustries(): Observable<IndustryOption[]> {
    return this.http.get<IndustryOption[]>(`${this.apiConfig.apiBaseUrl}/community/industries/`);
  }

  getCommunityPosts(query: CommunityPostQuery = {}): Observable<CommunityPostPage> {
    let params = new HttpParams();
    if (query.purpose) params = params.set('purpose', query.purpose);
    if (query.page && query.page > 1) params = params.set('page', query.page);
    return this.http.get<CommunityPostPage>(`${this.apiConfig.apiBaseUrl}/community/posts/`, {
      params,
      withCredentials: true,
    });
  }

  getCommunityPost(publicId: string): Observable<CommunityPost> {
    return this.http.get<CommunityPost>(
      `${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(publicId)}/`,
      { withCredentials: true },
    );
  }

  createCommunityPost(payload: CommunityPostCreatePayload, idempotencyKey: string): Observable<CommunityPost> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityPost>(`${this.apiConfig.apiBaseUrl}/community/posts/`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey }, withCredentials: true,
      })),
    );
  }

  updateCommunityPost(publicId: string, payload: CommunityPostUpdatePayload): Observable<CommunityPost> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.patch<CommunityPost>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(publicId)}/`, payload, { withCredentials: true })),
    );
  }

  deleteCommunityPost(publicId: string): Observable<void> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.delete<void>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(publicId)}/`, { withCredentials: true })),
    );
  }

  getCommunityReplies(postId: string, page = 1): Observable<CommunityReplyPage> {
    let params = new HttpParams();
    if (page > 1) params = params.set('page', page);
    return this.http.get<CommunityReplyPage>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/replies/`, { params, withCredentials: true });
  }

  createCommunityReply(postId: string, payload: CommunityReplyCreatePayload, idempotencyKey: string): Observable<CommunityReply> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityReply>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/replies/`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey }, withCredentials: true,
      })),
    );
  }

  editCommunityReply(postId: string, replyId: string, body: string): Observable<CommunityReply> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.patch<CommunityReply>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/replies/${encodeURIComponent(replyId)}/`, { body }, { withCredentials: true })),
    );
  }

  deleteCommunityReply(postId: string, replyId: string): Observable<void> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.delete<void>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/replies/${encodeURIComponent(replyId)}/`, { withCredentials: true })),
    );
  }

  reportCommunityPost(postId: string, payload: CommunityReportPayload): Observable<CommunityReportAcknowledgement> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityReportAcknowledgement>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/report/`, payload, { withCredentials: true })),
    );
  }

  reportCommunityReply(postId: string, replyId: string, payload: CommunityReportPayload): Observable<CommunityReportAcknowledgement> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityReportAcknowledgement>(`${this.apiConfig.apiBaseUrl}/community/posts/${encodeURIComponent(postId)}/replies/${encodeURIComponent(replyId)}/report/`, payload, { withCredentials: true })),
    );
  }

  getDirectory(query: DirectoryQuery = {}): Observable<DirectoryPage> {
    let params = new HttpParams();
    for (const key of ['q', 'industry', 'skill', 'interest'] as const) {
      const value = query[key]?.trim();
      if (value) params = params.set(key, value);
    }
    if (query.page && query.page > 1) params = params.set('page', query.page);
    if (query.page_size) params = params.set('page_size', query.page_size);

    return this.http.get<DirectoryPage>(`${this.apiConfig.apiBaseUrl}/community/directory/`, {
      params,
      withCredentials: true,
    });
  }

  getDirectoryProfile(directoryId: string): Observable<DirectoryDetail> {
    return this.http.get<DirectoryDetail>(
      `${this.apiConfig.apiBaseUrl}/community/directory/${encodeURIComponent(directoryId)}/`,
      { withCredentials: true },
    );
  }

  getConnections(page = 1): Observable<ConnectionPage<ConnectionRecord>> {
    let params = new HttpParams();
    if (page > 1) params = params.set('page', page);
    return this.http.get<ConnectionPage<ConnectionRecord>>(`${this.apiConfig.apiBaseUrl}/community/connections/`, {
      params,
      withCredentials: true,
    });
  }

  getConnectionRequests(direction: 'incoming' | 'outgoing', page = 1, pageSize?: number): Observable<ConnectionPage<ConnectionRequestRecord>> {
    let params = new HttpParams().set('direction', direction);
    if (page > 1) params = params.set('page', page);
    if (pageSize) params = params.set('page_size', pageSize);
    return this.http.get<ConnectionPage<ConnectionRequestRecord>>(`${this.apiConfig.apiBaseUrl}/community/connections/requests/`, {
      params,
      withCredentials: true,
    });
  }

  sendConnectionRequest(directoryId: string): Observable<ConnectionMutationResponse> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<ConnectionMutationResponse>(
        `${this.apiConfig.apiBaseUrl}/community/connections/requests/`,
        { directory_id: directoryId },
        { withCredentials: true },
      )),
    );
  }

  acceptConnection(connectionId: string): Observable<ConnectionMutationResponse> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<ConnectionMutationResponse>(
        `${this.apiConfig.apiBaseUrl}/community/connections/${encodeURIComponent(connectionId)}/accept/`,
        {},
        { withCredentials: true },
      )),
    );
  }

  declineConnection(connectionId: string): Observable<ConnectionMutationResponse> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<ConnectionMutationResponse>(
        `${this.apiConfig.apiBaseUrl}/community/connections/${encodeURIComponent(connectionId)}/decline/`,
        {},
        { withCredentials: true },
      )),
    );
  }

  removeConnection(connectionId: string): Observable<void> {
    return this.auth.bootstrapCsrf().pipe(
      switchMap(() => this.http.delete<void>(
        `${this.apiConfig.apiBaseUrl}/community/connections/${encodeURIComponent(connectionId)}/`,
        { withCredentials: true },
      )),
    );
  }
}
