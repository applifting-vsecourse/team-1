import { ErrorCode } from "@/shared/errors/error-code"

export type InvitationTimes = {
  acceptedAt: Date | null
  cancelledAt: Date | null
  /** Null = no expiry. */
  expiresAt: Date | null
}

/** Whether the invitation can still be accepted: not used, not cancelled, not expired. */
export function isInvitationPending(invitation: InvitationTimes, now: Date): boolean {
  const { acceptedAt, cancelledAt, expiresAt } = invitation
  return !acceptedAt && !cancelledAt && (!expiresAt || expiresAt > now)
}

export type InvitationAccount = { id: string; accountType: string; hasMembership: boolean }

/** An organizer may return with the same account only after their previous membership ended. */
export function canInviteAccount(account: InvitationAccount | null): boolean {
  return !account || (account.accountType === "ORGANIZER" && !account.hasMembership)
}

export type RestoredMembership = {
  userId: string
  organizationId: string
  accessRemovedAt: null
  isEmailVerified: true
}

/** The invitation proves ownership of its address, but only its signed-in owner can join. */
export function returningMembership(
  account: InvitationAccount | null,
  userId: string,
  organizationId: string,
): RestoredMembership | null {
  if (account?.id !== userId || !canInviteAccount(account)) return null
  return { userId, organizationId, accessRemovedAt: null, isEmailVerified: true }
}

/** Why an e-mail can't be invited, or null when it can. */
export function invitationRefusal(facts: {
  account: InvitationAccount | null
  /** This organization's invitations of the e-mail. */
  invitations: InvitationTimes[]
  now: Date
}): Extract<ErrorCode, "EMAIL_ALREADY_REGISTERED" | "INVITATION_ALREADY_SENT"> | null {
  if (!canInviteAccount(facts.account)) return "EMAIL_ALREADY_REGISTERED"
  const isPending = facts.invitations.some((item) => isInvitationPending(item, facts.now))
  return isPending ? "INVITATION_ALREADY_SENT" : null
}

/**
 * All members have the same rights (D-324): anyone removes anyone, except themselves — so an
 * organization never loses its last organizer.
 */
export function canRemoveMember(actorId: string, memberId: string): boolean {
  return actorId !== memberId
}
