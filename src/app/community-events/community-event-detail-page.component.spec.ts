import { classifyCommunityEventDetailError } from './community-event-detail-page.component';

describe('classifyCommunityEventDetailError', () => {
  it('keeps server failures distinct from unavailable or authorization states', () => {
    expect(classifyCommunityEventDetailError(500)).toBe('server');
    expect(classifyCommunityEventDetailError(0)).toBe('server');
    expect(classifyCommunityEventDetailError(404)).toBe('unavailable');
    expect(classifyCommunityEventDetailError(403)).toBe('authorization');
  });
});
