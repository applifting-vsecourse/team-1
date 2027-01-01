import { TriangleAlert, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { translatedErrorMessage } from "@/lib/api-client"

import { useInvitationForm } from "@/features/auth/components/AcceptInvitation/hooks/useInvitationForm"
import { InvitationFields } from "@/features/auth/components/AcceptInvitation/InvitationFields"
import { StatusIcon } from "@/features/auth/components/StatusIcon"

// Figma (Design system v2): #11 / Přijetí pozvánky · nastavení účtu / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-239064
// Figma (Design system v2): #11 / Přijetí pozvánky · nastavení účtu / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-239181
export function InvitationForm({
  token,
  email,
  organizationName,
  inviterName,
  onInvalid,
}: {
  token: string
  email: string
  organizationName: string
  inviterName: string | null
  onInvalid: () => void
}) {
  const { t } = useTranslation("auth")
  const form = useInvitationForm({ token, email, onInvalid })
  const { mutation } = form

  return (
    <>
      <StatusIcon
        icon={Users}
        tone="brand"
      />
      <h1 className="text-center text-2xl font-bold">{t("invitation.title")}</h1>
      {/* The inviter's account is gone: no frame words that, so the sentence is left out. */}
      {inviterName ? (
        <p className="text-center text-muted-foreground">
          {t("invitation.description", {
            inviter: inviterName,
            // „z. s.“ ends the sentence's first clause with its own dot.
            organization: organizationName.replace(/\.$/, ""),
          })}
        </p>
      ) : null}
      <form
        noValidate
        onSubmit={form.submit}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label
            htmlFor="invitation-email"
            className="text-muted-foreground"
          >
            {t("invitation.email")}
          </Label>
          <Input
            id="invitation-email"
            type="email"
            autoComplete="username"
            value={email}
            disabled
          />
        </div>
        <InvitationFields
          name={form.name}
          password={form.password}
          hasNameError={form.hasNameError}
          hasPasswordError={form.hasPasswordError}
          onNameChange={form.setName}
          onPasswordChange={form.setPassword}
        />
        {mutation.error ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>
              {translatedErrorMessage(mutation.error) ?? t("invitation.failed")}
            </AlertTitle>
          </Alert>
        ) : null}
        <PendingButton
          type="submit"
          size="lg"
          className="h-12 w-full"
          isPending={mutation.isPending}
        >
          {t("invitation.submit")}
        </PendingButton>
      </form>
    </>
  )
}
