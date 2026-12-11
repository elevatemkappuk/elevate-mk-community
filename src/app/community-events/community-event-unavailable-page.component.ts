import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { CommunityAuthService } from '../api/community-auth.service';

@Component({
  selector: 'app-community-event-unavailable-page',
  imports: [CommunityHeaderComponent, RouterLink],
  templateUrl: './community-event-unavailable-page.component.html',
  styleUrl: './community-event-unavailable-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityEventUnavailablePageComponent {
  private readonly auth = inject(CommunityAuthService);
  private readonly router = inject(Router);
  readonly signingOut = signal(false);
  signOut(): void { if (this.signingOut()) return; this.signingOut.set(true); this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) }); }
}
