import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CommunityAttendee } from '../api/community-api.service';
import { ProfileAvatarComponent } from '../shared/ui/profile-avatar/profile-avatar.component';

@Component({
  selector: 'app-community-event-attendee-card',
  imports: [ProfileAvatarComponent, RouterLink],
  templateUrl: './community-event-attendee-card.component.html',
  styleUrl: './community-event-attendee-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityEventAttendeeCardComponent {
  readonly attendee = input.required<CommunityAttendee>();

  initials(): string {
    const attendee = this.attendee();
    return `${attendee.first_name.charAt(0)}${attendee.last_name.charAt(0)}`.toUpperCase();
  }

  professionalSummary(): string {
    const professional = this.attendee().professional;
    return [professional.job_title, professional.company].filter(Boolean).join(' at ');
  }
}
