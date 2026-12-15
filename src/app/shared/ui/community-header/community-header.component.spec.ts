import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';

import { CommunityHeaderComponent } from './community-header.component';

@Component({ standalone: true, template: '' })
class RouteStubComponent {}

describe('CommunityHeaderComponent', () => {
  let fixture: ComponentFixture<CommunityHeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommunityHeaderComponent],
      providers: [provideRouter([
        { path: 'community', component: RouteStubComponent },
        { path: 'community/community', component: RouteStubComponent },
        { path: 'community/profile', component: RouteStubComponent },
      ])],
    }).compileComponents();
    fixture = TestBed.createComponent(CommunityHeaderComponent);
    fixture.componentRef.setInput('authenticated', true);
    fixture.detectChanges();
  });

  it('keeps Community, Events and Connect in the primary navigation with profile actions grouped', () => {
    const links = [...fixture.nativeElement.querySelectorAll('.authenticated-nav a')] as HTMLAnchorElement[];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Community', 'Events', 'My Events', 'Connect']);
    expect(links[0].getAttribute('href')).toBe('/community');
    expect(fixture.nativeElement.querySelector('.profile-menu-trigger')).not.toBeNull();
  });

  it('marks Community active only for the exact landing route', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/community');
    fixture.detectChanges();
    const home = fixture.nativeElement.querySelector('.authenticated-nav a[href="/community"]') as HTMLAnchorElement;
    expect(home.classList.contains('active')).toBe(true);
    expect(home.getAttribute('aria-current')).toBe('page');

    await router.navigateByUrl('/community/profile');
    fixture.detectChanges();
    expect(home.classList.contains('active')).toBe(false);
    expect(home.getAttribute('aria-current')).toBeNull();
  });

  it('opens an accessible profile menu with account actions', () => {
    const trigger = fixture.nativeElement.querySelector('.profile-menu-trigger') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.profile-menu-panel a[href="/community/profile"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.profile-menu-panel a[href="/community/account"]')).not.toBeNull();
  });
});
