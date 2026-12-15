import { safeCommunityReturnUrl } from './community-auth.guard';

describe('safeCommunityReturnUrl', () => {
  it('preserves internal Community Event deep links', () => {
    expect(safeCommunityReturnUrl('/community/events/event-1')).toBe('/community/events/event-1');
  });

  it('rejects external and protocol-relative redirects', () => {
    expect(safeCommunityReturnUrl('https://evil.example')).toBe('/community');
    expect(safeCommunityReturnUrl('//evil.example')).toBe('/community');
    expect(safeCommunityReturnUrl('/join')).toBe('/community');
  });
});
