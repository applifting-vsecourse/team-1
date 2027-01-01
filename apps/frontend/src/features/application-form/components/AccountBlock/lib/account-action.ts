import type { SubmissionStatus } from "@/features/application-form/api/submissionStatus"

export type SignedInParticipant = { email: string; mustSetPassword: boolean }

export type AccountAction =
  | { kind: "setPassword" }
  | { kind: "viewApplication"; applicationId: string }
  | { kind: "viewApplications" }
  | { kind: "signIn" }

/** What the applicant can do to get back to the submission; `null` while the session is being read. */
export function accountAction(
  data: SubmissionStatus,
  signedInParticipant: SignedInParticipant | "loading" | null,
): AccountAction | null {
  if (signedInParticipant === "loading") return null
  // A signed-in participant whose account owns the submission (same e-mail) is already in:
  // the link opens the application. Everyone else keeps the sign-in link.
  const isOwner = signedInParticipant?.email.toLowerCase() === data.email.toLowerCase()
  if (!isOwner) return { kind: "signIn" }
  // Without a password the participant has to set one first, which always ends on the list of
  // applications — so the action says what it really does instead of promising the detail.
  if (signedInParticipant?.mustSetPassword) return { kind: "setPassword" }
  const [onlyApplication] = data.applications
  return data.applications.length === 1 && onlyApplication
    ? { kind: "viewApplication", applicationId: onlyApplication.id }
    : { kind: "viewApplications" }
}
