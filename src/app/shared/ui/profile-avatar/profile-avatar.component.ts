import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, HostBinding, Input, OnChanges, OnDestroy, SimpleChanges, inject, signal } from '@angular/core';

@Component({
  selector: 'app-profile-avatar',
  templateUrl: './profile-avatar.component.html',
  styleUrl: './profile-avatar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileAvatarComponent implements OnChanges, OnDestroy {
  private readonly http = inject(HttpClient);
  @Input() photoUrl: string | null = null;
  @Input() initials = '';
  @Input() altText = 'Profile photo';
  @Input() size: 'default' | 'hero' | 'compact' | 'detail' = 'default';

  @HostBinding('class.profile-avatar--hero')
  get isHero(): boolean {
    return this.size === 'hero';
  }

  @HostBinding('class.profile-avatar--compact')
  get isCompact(): boolean {
    return this.size === 'compact';
  }

  @HostBinding('class.profile-avatar--detail')
  get isDetail(): boolean {
    return this.size === 'detail';
  }

  readonly imageFailed = signal(false);
  readonly resolvedPhotoUrl = signal<string | null>(null);
  private requestVersion = 0;
  private objectUrl: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['photoUrl']) return;
    this.imageFailed.set(false);
    this.clearResolvedPhoto();
    const version = ++this.requestVersion;
    if (!this.photoUrl) return;
    this.http.get(this.photoUrl, { withCredentials: true, responseType: 'blob' }).subscribe({
      next: (blob) => {
        if (version !== this.requestVersion) return;
        this.objectUrl = URL.createObjectURL(blob);
        this.resolvedPhotoUrl.set(this.objectUrl);
      },
      error: () => {
        if (version === this.requestVersion) this.imageFailed.set(true);
      },
    });
  }

  onImageError(): void {
    this.imageFailed.set(true);
    this.clearResolvedPhoto();
  }

  get showPhoto(): boolean {
    return Boolean(this.resolvedPhotoUrl()) && !this.imageFailed();
  }

  ngOnDestroy(): void {
    this.requestVersion += 1;
    this.clearResolvedPhoto();
  }

  private clearResolvedPhoto(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.resolvedPhotoUrl.set(null);
  }
}
