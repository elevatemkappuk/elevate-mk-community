import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CommunityApiService, CommunityEvent, CommunityEventAudience, CommunityEventFormat, CommunityEventLifecycle } from '../api/community-api.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { CommunityEventCardComponent } from './community-event-card.component';

type DiscoveryView = 'upcoming' | 'ongoing' | 'past';

@Component({ selector: 'app-community-events-page', imports: [CommunityHeaderComponent, CommunityEventCardComponent, RouterLink], templateUrl: './community-events-page.component.html', styleUrl: './community-events-page.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityEventsPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService); private readonly auth = inject(CommunityAuthService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router);
  private routeSubscription?: Subscription; private requestSubscription?: Subscription; private authEpochSubscription?: Subscription; private requestSequence = 0;
  readonly events = signal<CommunityEvent[]>([]); readonly count = signal(0); readonly page = signal(1); readonly loading = signal(true); readonly error = signal(false); readonly signingOut = signal(false);
  readonly view = signal<DiscoveryView>('upcoming'); readonly query = signal(''); readonly location = signal(''); readonly fromDate = signal(''); readonly toDate = signal(''); readonly format = signal<CommunityEventFormat | ''>(''); readonly audience = signal<CommunityEventAudience | ''>(''); readonly dateError = signal(false);

  ngOnInit(): void { this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => { this.requestSequence += 1; this.requestSubscription?.unsubscribe(); this.events.set([]); this.count.set(0); this.loading.set(false); this.error.set(true); }); this.routeSubscription = this.route.queryParamMap.subscribe((params) => { const requestedView = params.get('view'); this.view.set(requestedView === 'past' || requestedView === 'ongoing' ? requestedView : 'upcoming'); this.query.set(params.get('q') ?? ''); this.location.set(params.get('location') ?? ''); this.fromDate.set(params.get('from_date') ?? ''); this.toDate.set(params.get('to_date') ?? ''); this.format.set(this.validFormat(params.get('format'))); this.audience.set(this.validAudience(params.get('audience'))); this.page.set(Math.max(1, Number(params.get('page') ?? 1) || 1)); this.load(); }); }
  ngOnDestroy(): void { this.routeSubscription?.unsubscribe(); this.requestSubscription?.unsubscribe(); this.authEpochSubscription?.unsubscribe(); }
  signOut(): void { if (this.signingOut()) return; this.events.set([]); this.count.set(0); this.signingOut.set(true); this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) }); }
  selectView(view: DiscoveryView): void { this.updateUrl({ view: view === 'upcoming' ? null : view, page: null }); }
  applyFilters(): void { this.dateError.set(Boolean(this.fromDate() && this.toDate() && this.fromDate() > this.toDate())); if (this.dateError()) return; this.updateUrl({ q: this.query().trim() || null, location: this.location().trim() || null, from_date: this.fromDate() || null, to_date: this.toDate() || null, format: this.format() || null, audience: this.audience() || null, page: null }); }
  clearFilters(): void { this.dateError.set(false); this.query.set(''); this.location.set(''); this.fromDate.set(''); this.toDate.set(''); this.format.set(''); this.audience.set(''); this.updateUrl({ q: null, location: null, from_date: null, to_date: null, format: null, audience: null, page: null }); }
  clearSearch(): void { this.query.set(''); this.applyFilters(); }
  retry(): void { this.load(); }
  goToPage(page: number): void { if (page >= 1 && page <= this.pageCount()) this.updateUrl({ page }); }
  pageCount(): number { return Math.max(1, Math.ceil(this.count() / 20)); }
  hasFilters(): boolean { return Boolean(this.query() || this.location() || this.fromDate() || this.toDate() || this.format() || this.audience()); }

  private load(): void { const sequence = ++this.requestSequence; const epoch = this.auth.getAuthenticationEpoch(); this.requestSubscription?.unsubscribe(); this.loading.set(true); this.error.set(false); const lifecycle: CommunityEventLifecycle = this.view(); this.requestSubscription = this.api.getEvents({ q: this.query(), location: this.location(), from_date: this.fromDate(), to_date: this.toDate(), format: this.format() || undefined, audience: this.audience() || undefined, lifecycle, page: this.page() }).subscribe({ next: (response) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.events.set(response.results); this.count.set(response.count); this.loading.set(false); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.events.set([]); this.count.set(0); this.loading.set(false); this.error.set(true); } }); }
  private updateUrl(values: Record<string, string | number | null>): void { void this.router.navigate([], { relativeTo: this.route, queryParams: values, queryParamsHandling: 'merge' }); }
  private validFormat(value: string | null): CommunityEventFormat | '' { return value === 'IN_PERSON' || value === 'ONLINE' ? value : ''; }
  private validAudience(value: string | null): CommunityEventAudience | '' { return value === 'PUBLIC' || value === 'MEMBERS_ONLY' ? value : ''; }
}
