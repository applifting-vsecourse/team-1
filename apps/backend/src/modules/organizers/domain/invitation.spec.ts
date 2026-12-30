import {
  canInviteAccount,
  canRemoveMember,
  invitationRefusal,
  InvitationTimes,
  isInvitationPending,
  returningMembership,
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

  it("only lets an organizer without a membership return", () => {
    const organizer = { id: "u", accountType: "ORGANIZER", hasMembership: false }
    expect(canInviteAccount(organizer)).toBe(true)
    expect(canInviteAccount({ ...organizer, hasMembership: true })).toBe(false)
    expect(canInviteAccount({ ...organizer, accountType: "PARTICIPANT" })).toBe(false)
  })

  it("clears lost access and verifies only the matching, unassigned organizer", () => {
    const account = { id: "u", accountType: "ORGANIZER", hasMembership: false }
    expect(returningMembership(account, "u", "org")).toEqual({
      userId: "u",
      organizationId: "org",
      accessRemovedAt: null,
      isEmailVerified: true,
    })
    expect(returningMembership(null, "u", "org")).toBeNull()
    expect(returningMembership(account, "other", "org")).toBeNull()
    expect(returningMembership({ ...account, hasMembership: true }, "u", "org")).toBeNull()
    expect(returningMembership({ ...account, accountType: "PARTICIPANT" }, "u", "org")).toBeNull()
  })

  it("refuses a blocked account or a pending invitation", () => {
    const refusal = (isRegistered: boolean, invitations = [pending]): string | null =>
      invitationRefusal({
        account: isRegistered
          ? { id: "u", accountType: "PARTICIPANT", hasMembership: false }
          : null,
        invitations,
        now,
      })
    expect(refusal(true, [])).toBe("EMAIL_ALREADY_REGISTERED")
    expect(refusal(false)).toBe("INVITATION_ALREADY_SENT")
    expect(refusal(false, [{ ...pending, cancelledAt: now }])).toBeNull()
  })

  it("lets an organizer remove anyone but themselves", () => {
    expect(canRemoveMember("a", "b")).toBe(true)
    expect(canRemoveMember("a", "a")).toBe(false)
  })
})
