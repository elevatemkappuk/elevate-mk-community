import { ChangeDetectionStrategy, Component, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityApiService, CommunityAttendee, CommunityEventAttendeePreview } from '../api/community-api.service';
import { CommunityEventAttendeeCardComponent } from './community-event-attendee-card.component';

@Component({
  selector: 'app-community-event-attendee-preview',
  imports: [CommunityEventAttendeeCardComponent, RouterLink],
  templateUrl: './community-event-attendee-preview.component.html',
  styleUrl: './community-event-attendee-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityEventAttendeePreviewComponent implements OnChanges, OnDestroy {
  private readonly api = inject(CommunityApiService);
  private readonly auth = inject(CommunityAuthService);
  private requestSubscription?: Subscription;
  private authEpochSubscription?: Subscription;
  private requestSequence = 0;

  @Input({ required: true }) eventPublicId = '';

  readonly preview = signal<CommunityEventAttendeePreview | null>(null);
  readonly loading = signal(true);
  readonly error = signal<'unavailable' | 'server' | null>(null);

  ngOnChanges(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.requestSubscription?.unsubscribe();
    this.authEpochSubscription?.unsubscribe();
  }

  retry(): void { this.load(); }

  attendeeCards(): CommunityAttendee[] { return this.preview()?.attendees ?? []; }

  confirmedCountLabel(): string {
    const count = this.preview()?.confirmed_count;
    return count === null || count === undefined ? '' : `${count} confirmed registration${count === 1 ? '' : 's'}`;
  }

  attendeeLinkLabel(): string { return this.preview()?.has_more ? 'View all attendees' : 'View attendees'; }

  private load(): void {
    if (!this.eventPublicId) {
      this.loading.set(false);
      this.error.set('unavailable');
      return;
    }
    const sequence = ++this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    this.requestSubscription?.unsubscribe();
    this.preview.set(null);
    this.loading.set(true);
    this.error.set(null);
    if (!this.authEpochSubscription) {
      this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
        this.requestSequence += 1;
        this.requestSubscription?.unsubscribe();
        this.preview.set(null);
        this.loading.set(false);
        this.error.set('unavailable');
      });
    }
    this.requestSubscription = this.api.getEventAttendeePreview(this.eventPublicId).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.preview.set(response);
        this.loading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return;
        this.loading.set(false);
        this.error.set(error.status === 404 || error.status === 403 ? 'unavailable' : 'server');
      },
    });
  }
}
