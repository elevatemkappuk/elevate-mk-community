import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged, forkJoin } from 'rxjs';

import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityApiService, CommunityEventDetail, CommunityEventAttendeePage } from '../api/community-api.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { CommunityEventAttendeeCardComponent } from './community-event-attendee-card.component';

type AttendeePageError = 'unavailable' | 'server';

@Component({
  selector: 'app-community-event-attendees-page',
  imports: [CommunityHeaderComponent, CommunityEventAttendeeCardComponent, RouterLink, ReactiveFormsModule],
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
  private searchSubscription?: Subscription;
  private requestSequence = 0;
  private readonly pageSize = 20;

  readonly event = signal<CommunityEventDetail | null>(null);
  readonly attendees = signal<CommunityEventAttendeePage | null>(null);
  readonly initialLoading = signal(true);
  readonly searchLoading = signal(false);
  readonly error = signal<AttendeePageError | null>(null);
  readonly searchError = signal<AttendeePageError | null>(null);
  readonly signingOut = signal(false);
  readonly page = signal(1);
  readonly hasNext = signal(false);
  readonly hasPrevious = signal(false);
  readonly searchControl = new FormControl('', { nonNullable: true });

  ngOnInit(): void {
    this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
      this.requestSequence += 1;
      this.requestSubscription?.unsubscribe();
      this.event.set(null);
      this.attendees.set(null);
      this.initialLoading.set(false);
      this.searchLoading.set(false);
      this.error.set('unavailable');
      this.searchError.set(null);
    });
    this.searchSubscription = this.searchControl.valueChanges.pipe(
      debounceTime(350),
      distinctUntilChanged(),
    ).subscribe((value) => {
      this.page.set(1);
      this.loadAttendees(this.route.snapshot.paramMap.get('eventId'), 1, value);
    });
    this.load(this.route.snapshot.paramMap.get('eventId'));
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
    this.authEpochSubscription?.unsubscribe();
    this.searchSubscription?.unsubscribe();
  }

  retry(): void { this.load(this.route.snapshot.paramMap.get('eventId')); }

  clearSearch(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.page.set(1);
    this.loadAttendees(this.route.snapshot.paramMap.get('eventId'), 1, '');
  }

  goToPage(page: number): void {
    if (page < 1 || (page > this.page() && !this.hasNext()) || (page < this.page() && !this.hasPrevious())) return;
    this.page.set(page);
    this.loadAttendees(this.route.snapshot.paramMap.get('eventId'), page, this.searchControl.value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  hasSearch(): boolean { return Boolean(this.searchControl.value.trim()); }

  totalPages(): number { return Math.max(1, Math.ceil((this.attendees()?.count ?? 0) / this.pageSize)); }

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
    this.page.set(1);
    this.hasNext.set(false);
    this.hasPrevious.set(false);
    this.initialLoading.set(true);
    this.searchLoading.set(false);
    this.error.set(null);
    this.searchError.set(null);
    if (!publicId) {
      this.initialLoading.set(false);
      this.error.set('unavailable');
      return;
    }
    this.requestSubscription = forkJoin({ event: this.api.getEvent(publicId), attendees: this.api.getEventAttendees(publicId) }).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.event.set(response.event);
        this.attendees.set(response.attendees);
        this.hasNext.set(Boolean(response.attendees.next));
        this.hasPrevious.set(Boolean(response.attendees.previous));
        this.initialLoading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.initialLoading.set(false);
        this.error.set(error.status === 403 || error.status === 404 ? 'unavailable' : 'server');
      },
    });
  }

  private loadAttendees(publicId: string | null, page: number, query: string): void {
    if (!publicId || this.initialLoading() && !this.event()) return;
    const sequence = ++this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    this.requestSubscription?.unsubscribe();
    this.searchLoading.set(true);
    this.searchError.set(null);
    this.requestSubscription = this.api.getEventAttendees(publicId, { q: query, page }).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.attendees.set(response);
        this.page.set(page);
        this.hasNext.set(Boolean(response.next));
        this.hasPrevious.set(Boolean(response.previous));
        this.searchLoading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.searchLoading.set(false);
        if (error.status === 403 || error.status === 404) {
          this.event.set(null);
          this.attendees.set(null);
          this.error.set('unavailable');
          this.searchError.set(null);
        } else {
          this.searchError.set('server');
        }
      },
    });
  }
}
