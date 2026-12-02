import { authKeys } from "@/lib/auth-keys"
import { organizerKeys } from "@/lib/queryKeys"

/** Keys of the auth feature beyond the session (`lib/auth-keys.ts`). */
export const accountKeys = {
  emailVerificationBypass: () => [...authKeys.all(), "email-verification-bypass"] as const,
  onboardingOrganizations: () => [...organizerKeys.all(), "onboarding", "organizations"] as const,
  onboardingOrganization: (id: string) =>
    [...organizerKeys.all(), "onboarding", "organization", id] as const,
}
