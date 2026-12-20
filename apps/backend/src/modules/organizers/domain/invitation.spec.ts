import {
  canRemoveMember,
  invitationRefusal,
  InvitationTimes,
  isInvitationPending,
} from "./invitation"

const now = new Date("2026-12-17T12:00:00Z")
const pending: InvitationTimes = { acceptedAt: null, cancelledAt: null, expiresAt: null }

describe("organizer invitations", () => {
  it("is pending until accepted, cancelled or expired", () => {
    expect(isInvitationPending(pending, now)).toBe(true)
    expect(isInvitationPending({ ...pending, expiresAt: new Date("2026-12-18") }, now)).toBe(true)
    expect(isInvitationPending({ ...pending, expiresAt: now }, now)).toBe(false)
    expect(isInvitationPending({ ...pending, acceptedAt: now }, now)).toBe(false)
    expect(isInvitationPending({ ...pending, cancelledAt: now }, now)).toBe(false)
  })

  it("refuses an e-mail with an account or with a pending invitation", () => {
    const refusal = (isRegistered: boolean, invitations = [pending]): string | null =>
      invitationRefusal({ isRegistered, invitations, now })
    expect(refusal(true, [])).toBe("EMAIL_ALREADY_REGISTERED")
    expect(refusal(false)).toBe("INVITATION_ALREADY_SENT")
    expect(refusal(false, [{ ...pending, cancelledAt: now }])).toBeNull()
  })

  it("lets an organizer remove anyone but themselves", () => {
    expect(canRemoveMember("a", "b")).toBe(true)
    expect(canRemoveMember("a", "a")).toBe(false)
  })
})
