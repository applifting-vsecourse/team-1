import type { MouseEvent, ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { AuthLayout } from "@/components/templates/AuthLayout"
import { Button } from "@/components/ui/button"

import type { RegistrationStep } from "@/features/auth/components/RegistrationLayout/constants"
import { StepDots } from "@/features/auth/components/RegistrationLayout/StepDots"
import { useSignOut } from "@/features/auth/hooks/useSignOut"

type Props = {
  children: ReactNode
  /** The step of the wizard; `null` on the final „Organizace je připravená“, which has no dots. */
  step?: RegistrationStep | null
  /** Signed-in organizer setting up the organization: „Odhlásit se“ in the header, the logo signs out too. */
  isSignedIn?: boolean
}

/** The organizer registration wizard: account, organization, profile — one card on the Backdrop. */
// Figma (Design system v2): Rozpracované návrhy / Registrace organizátora · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27462-8762 (Účet; Organizace 27462-8916, Profil 27462-9055, Hotovo 27462-9214)
export function RegistrationLayout({ children, step = "accountStep", isSignedIn = false }: Props) {
  const { t } = useTranslation("auth")
  const signOut = useSignOut()

  // Home and sign-in both bounce a signed-in organizer back into onboarding, so the only way out is
  // sign-out, from the button and from the logo. A modified click opens a tab as usual.
  const signOutByLogo = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (!signOut.isPending) signOut.mutate()
  }

  return (
    <AuthLayout
      headerAction={
        isSignedIn ? (
          <Button
            variant="ghost"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            {t("menu.signOut")}
          </Button>
        ) : undefined
      }
      onLogoClick={isSignedIn ? signOutByLogo : undefined}
      hasOrganizersLink={!isSignedIn}
      below={step ? <StepDots step={step} /> : undefined}
    >
      {children}
    </AuthLayout>
  )
}
