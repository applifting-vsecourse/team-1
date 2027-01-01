import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { SubmissionStatus } from "@/features/application-form/api/submissionStatus"
import { AccountActionLink } from "@/features/application-form/components/AccountBlock/AccountActionLink"
import {
  accountAction,
  type SignedInParticipant,
} from "@/features/application-form/components/AccountBlock/lib/account-action"

// Figma v2: "Jak se k přihlášce vrátíte" in 15751-1267 / 15314-2 (new account). The existing-account
// text keeps its story copy (V06), the frame draws only the new account.
export function AccountBlock({
  data,
  signedInParticipant,
}: {
  data: SubmissionStatus
  signedInParticipant: SignedInParticipant | "loading" | null
}) {
  const { t } = useTranslation("applicationForm")
  const kind = data.isNewAccount ? "newAccount" : "existingAccount"
  const action = accountAction(data, signedInParticipant)

  return (
    <section className="flex flex-col items-center gap-2 rounded-lg border border-border-strong bg-wash p-4 text-center">
      <h2 className="text-xl font-bold">{t("confirmation.account.title")}</h2>
      <p className="max-w-140">{t(`confirmation.account.${kind}`, { email: data.email })}</p>
      <p className="text-sm text-muted-foreground">{t("confirmation.account.noEmail")}</p>
      {action ? (
        <Button
          asChild
          variant="outline"
          size="lg"
          className="min-w-55"
        >
          <AccountActionLink
            action={action}
            kind={kind}
          />
        </Button>
      ) : null}
    </section>
  )
}
