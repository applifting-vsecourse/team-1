import { UserX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { AuthLayout } from "@/components/templates/AuthLayout"

import { StatusIcon } from "@/features/auth/components/StatusIcon"
import { useSignOut } from "@/features/auth/hooks/useSignOut"

/**
 * An invited organizer whose access was removed. No Figma frame yet: the kit's entry card, as
 * „Pozvánka už neplatí“ is drawn.
 */
export function NoOrganization() {
  const { t } = useTranslation("auth")
  const signOut = useSignOut()

  return (
    <AuthLayout>
      <StatusIcon
        icon={UserX}
        tone="muted"
      />
      <h1 className="text-center text-2xl font-bold">{t("noOrganization.title")}</h1>
      <p className="text-center text-muted-foreground">{t("noOrganization.description")}</p>
      <PendingButton
        variant="outline"
        size="lg"
        className="h-12 w-full"
        isPending={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        {t("noOrganization.signOut")}
      </PendingButton>
    </AuthLayout>
  )
}
