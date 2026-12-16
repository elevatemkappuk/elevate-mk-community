export type CommunityTicketStatusTone = 'valid' | 'warning' | 'invalid' | 'expired';

export interface CommunityTicketStatusInput {
  status: string;
  effectiveValid: boolean;
  reconfirmationRequired?: boolean;
  registrationLifecycle?: string | null;
  eventStatus?: string | null;
}

export interface CommunityTicketStatus {
  label: string;
  tone: CommunityTicketStatusTone;
}

/** Maps backend ticket state and lifecycle context to one user-facing status. */
export function communityTicketStatus(input: CommunityTicketStatusInput): CommunityTicketStatus {
  const status = input.status.toUpperCase();
  const lifecycle = (input.registrationLifecycle ?? '').toUpperCase();
  const eventStatus = (input.eventStatus ?? '').toUpperCase();

  if (lifecycle === 'CANCELLED' || eventStatus === 'CANCELLED' || status === 'INVALIDATED') {
    return { label: 'Invalid', tone: 'invalid' };
  }
  if (input.reconfirmationRequired || lifecycle === 'PENDING_RECONFIRMATION') {
    return { label: 'Temporarily invalid', tone: 'warning' };
  }
  if (status === 'REVOKED') return { label: 'Revoked', tone: 'invalid' };
  if (status === 'EXPIRED' || lifecycle === 'EXPIRED') return { label: 'Expired', tone: 'expired' };
  if (status === 'REPLACED') return { label: 'Replaced', tone: 'invalid' };
  if (input.effectiveValid) return { label: 'Valid', tone: 'valid' };

  // A stored ISSUED state is not sufficient to call a ticket valid.
  return { label: 'Invalid', tone: 'invalid' };
}
