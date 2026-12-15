import { describe, expect, it } from 'vitest';
import { communityTicketStatus } from './community-ticket-status';

describe('communityTicketStatus', () => {
  const base = { status: 'ISSUED', effectiveValid: false };

  it('uses effective validity for a valid ticket', () => {
    expect(communityTicketStatus({ ...base, effectiveValid: true })).toEqual({ label: 'Valid', tone: 'valid' });
  });

  it('prioritises pending reconfirmation over the stored issued state', () => {
    expect(communityTicketStatus({ ...base, reconfirmationRequired: true })).toEqual({ label: 'Temporarily invalid', tone: 'warning' });
  });

  it('prioritises Event cancellation over pending reconfirmation', () => {
    expect(communityTicketStatus({ ...base, reconfirmationRequired: true, eventStatus: 'CANCELLED' })).toEqual({ label: 'Invalid', tone: 'invalid' });
  });

  it('maps revoked, cancelled and expired tickets to their distinct labels', () => {
    expect(communityTicketStatus({ ...base, status: 'REVOKED' }).label).toBe('Revoked');
    expect(communityTicketStatus({ ...base, registrationLifecycle: 'CANCELLED' }).label).toBe('Invalid');
    expect(communityTicketStatus({ ...base, eventStatus: 'CANCELLED' }).label).toBe('Invalid');
    expect(communityTicketStatus({ ...base, status: 'EXPIRED' }).label).toBe('Expired');
  });

  it('fails closed when issued is not effective and no lifecycle reason is supplied', () => {
    expect(communityTicketStatus(base)).toEqual({ label: 'Invalid', tone: 'invalid' });
  });
});
