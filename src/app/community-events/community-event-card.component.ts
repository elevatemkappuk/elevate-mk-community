import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommunityEvent } from '../api/community-api.service';

@Component({ selector: 'app-community-event-card', imports: [RouterLink], templateUrl: './community-event-card.component.html', styleUrl: './community-event-card.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityEventCardComponent {
  readonly event = input.required<CommunityEvent>();
  dateLabel(event: CommunityEvent): string { return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: event.timezone }).format(new Date(event.start_at)); }
  timeLabel(event: CommunityEvent): string { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at)); }
  imageUrl(event: CommunityEvent): string | null { return event.media?.find((media) => media.purpose === 'COVER' && media.preview_url)?.preview_url ?? null; }
  summary(event: CommunityEvent): string { return event.promotional_summary || event.short_description || 'Discover this Elevate MK event.'; }
  location(event: CommunityEvent): string | null { return event.location ?? event.location_name ?? event.venue ?? null; }
}
