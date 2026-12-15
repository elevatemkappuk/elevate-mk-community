import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommunityEvent } from '../api/community-api.service';

@Component({ selector: 'app-community-next-event-card', imports: [RouterLink], templateUrl: './community-next-event-card.component.html', styleUrl: './community-next-event-card.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityNextEventCardComponent {
  readonly event = input.required<CommunityEvent>();
  dateLabel(): string { return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: this.event().timezone }).format(new Date(this.event().start_at)); }
  timeLabel(): string { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: this.event().timezone }).format(new Date(this.event().start_at)); }
  locationLabel(): string { const event = this.event(); return event.location || event.location_name || event.venue || (event.format === 'ONLINE' ? 'Online' : 'Location to be confirmed'); }
}
