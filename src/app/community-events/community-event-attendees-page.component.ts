import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';

import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityApiService, CommunityEventDetail, CommunityEventAttendeePage } from '../api/community-api.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { CommunityEventAttendeeCardComponent } from './community-event-attendee-card.component';

type AttendeePageError = 'unavailable' | 'server';

@Component({
  selector: 'app-community-event-attendees-page',
  imports: [CommunityHeaderComponent, CommunityEventAttendeeCardComponent, RouterLink],
  templateUrl: './community-event-attendees-page.component.html',
  styleUrl: './community-event-attendees-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityEventAttendeesPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService);
  private readonly auth = inject(CommunityAuthService);
  private readonly route = inject(ActivatedRoute);
  private requestSubscription?: Subscription;
  private authEpochSubscription?: Subscription;
  private requestSequence = 0;

  readonly event = signal<CommunityEventDetail | null>(null);
  readonly attendees = signal<CommunityEventAttendeePage | null>(null);
  readonly loading = signal(true);
  readonly error = signal<AttendeePageError | null>(null);
  readonly signingOut = signal(false);

  ngOnInit(): void {
    this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
      this.requestSequence += 1;
      this.requestSubscription?.unsubscribe();
      this.event.set(null);
      this.attendees.set(null);
      this.loading.set(false);
      this.error.set('unavailable');
    });
    this.load(this.route.snapshot.paramMap.get('eventId'));
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
    this.authEpochSubscription?.unsubscribe();
  }

  retry(): void { this.load(this.route.snapshot.paramMap.get('eventId')); }

  signOut(): void {
    if (this.signingOut()) return;
    this.requestSequence += 1;
    this.requestSubscription?.unsubscribe();
    this.event.set(null);
    this.attendees.set(null);
    this.signingOut.set(true);
    this.auth.logout().subscribe({ error: () => this.signingOut.set(false) });
  }

  dateLabel(): string {
    const event = this.event();
    return event ? new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: event.timezone }).format(new Date(event.start_at)) : '';
  }

  timeLabel(): string {
    const event = this.event();
    return event ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at)) : '';
  }

  communityConfirmedCountLabel(): string {
    const count = this.attendees()?.community_confirmed_count;
    return count === null || count === undefined ? '' : `${count} Community member${count === 1 ? '' : 's'} going`;
  }

  visibleCountLabel(): string {
    const count = this.attendees()?.count ?? 0;
    return `${count} visible attendee profile${count === 1 ? '' : 's'}`;
  }

  eventLink(): string[] {
    const publicId = this.route.snapshot.paramMap.get('eventId');
    return publicId ? ['/community/events', publicId] : ['/community/events'];
  }

  private load(publicId: string | null): void {
    const sequence = ++this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    this.requestSubscription?.unsubscribe();
    this.event.set(null);
    this.attendees.set(null);
    this.loading.set(true);
    this.error.set(null);
    if (!publicId) {
      this.loading.set(false);
      this.error.set('unavailable');
      return;
    }
    this.requestSubscription = forkJoin({ event: this.api.getEvent(publicId), attendees: this.api.getEventAttendees(publicId) }).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.event.set(response.event);
        this.attendees.set(response.attendees);
        this.loading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.loading.set(false);
        this.error.set(error.status === 403 || error.status === 404 ? 'unavailable' : 'server');
      },
    });
  }
}
