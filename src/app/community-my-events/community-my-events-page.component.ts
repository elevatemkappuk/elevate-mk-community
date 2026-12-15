import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { CommunityApiService, CommunityMyEventItem, CommunityMyEventsCategory } from '../api/community-api.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';

@Component({
  selector: 'app-community-my-events-page',
  imports: [CommunityHeaderComponent, RouterLink],
  templateUrl: './community-my-events-page.component.html',
  styleUrl: './community-my-events-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityMyEventsPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService);
  private readonly auth = inject(CommunityAuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private requestSubscription?: Subscription;
  private routeSubscription?: Subscription;
  private authEpochSubscription?: Subscription;
  private requestSequence = 0;

  readonly events = signal<CommunityMyEventItem[]>([]);
  readonly category = signal<CommunityMyEventsCategory>('upcoming');
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly count = signal(0);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly signingOut = signal(false);

  ngOnInit(): void {
    this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
      this.requestSequence += 1;
      this.requestSubscription?.unsubscribe();
      this.events.set([]);
      this.count.set(0);
      this.loading.set(false);
      this.error.set(true);
    });
    this.routeSubscription = this.route.queryParamMap.subscribe((params) => {
      const requested = params.get('category');
      this.category.set(requested === 'past' || requested === 'cancelled' ? requested : 'upcoming');
      this.page.set(Math.max(1, Number(params.get('page') ?? 1) || 1));
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.routeSubscription?.unsubscribe();
    this.requestSubscription?.unsubscribe();
    this.authEpochSubscription?.unsubscribe();
  }

  signOut(): void {
    if (this.signingOut()) return;
    this.requestSequence += 1;
    this.requestSubscription?.unsubscribe();
    this.events.set([]);
    this.count.set(0);
    this.signingOut.set(true);
    this.auth.logout().subscribe({ next: () => void this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) });
  }

  selectCategory(category: CommunityMyEventsCategory): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { category: category === 'upcoming' ? null : category, page: null }, queryParamsHandling: 'merge' });
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.pageCount()) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: { page }, queryParamsHandling: 'merge' });
    }
  }

  retry(): void { this.load(); }
  pageCount(): number { return Math.max(1, Math.ceil(this.count() / this.pageSize())); }
  dateLabel(item: CommunityMyEventItem): string { return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: item.event.timezone }).format(new Date(item.event.start_at)); }
  timeLabel(item: CommunityMyEventItem): string { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: item.event.timezone }).format(new Date(item.event.start_at)); }
  ticketLabel(status: string): string { return ({ VALID: 'Valid', ISSUED: 'Issued', REVOKED: 'Revoked', EXPIRED: 'Expired', REPLACED: 'Replaced', INVALIDATED: 'Invalidated' } as Record<string, string>)[status] ?? status; }
  participationLabel(state: string): string { return ({ CONFIRMED: 'Going', PENDING_RECONFIRMATION: 'Reconfirmation required', CANCELLED: 'Cancelled', EXPIRED: 'Expired' } as Record<string, string>)[state] ?? 'Participation recorded'; }
  availabilityLabel(value: string): string { return ({ DISABLED: 'Registration unavailable', NOT_CONFIGURED: 'External registration', EVENT_UNAVAILABLE: 'Event unavailable', PAUSED: 'Registration paused', CLOSED: 'Registration closed', FULL: 'Event full' } as Record<string, string>)[value] ?? ''; }
  isStaffCreated(item: CommunityMyEventItem): boolean { return item.participation?.registration_method === 'STAFF'; }
  isCancelledEvent(item: CommunityMyEventItem): boolean { return item.event.status === 'CANCELLED'; }
  reconfirmationDeadline(item: CommunityMyEventItem): string { const deadline = item.participation?.reconfirmation_deadline; return deadline ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: item.event.timezone }).format(new Date(deadline)) : ''; }

  private load(): void {
    const sequence = ++this.requestSequence;
    const category = this.category();
    const page = this.page();
    const epoch = this.auth.getAuthenticationEpoch();
    this.requestSubscription?.unsubscribe();
    this.loading.set(true);
    this.error.set(false);
    this.requestSubscription = this.api.getMyEvents(category, page, this.pageSize()).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || category !== this.category() || page !== this.page()) return;
        this.events.set(response.results);
        this.count.set(response.count);
        this.pageSize.set(response.page_size);
        this.loading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || category !== this.category() || page !== this.page()) return;
        this.events.set([]);
        this.count.set(0);
        this.loading.set(false);
        this.error.set(true);
      },
    });
  }
}
