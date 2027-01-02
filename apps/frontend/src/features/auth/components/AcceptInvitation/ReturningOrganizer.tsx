import { Link } from "@tanstack/react-router"
import { TriangleAlert, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import type {} from "@/features/auth/lib/password-reset-history-state"

import { PendingButton } from "@/components/atoms/PendingButton"
import { PasswordInput } from "@/components/molecules/PasswordInput"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { translatedErrorMessage } from "@/lib/api-client"

import { useReturningOrganizer } from "@/features/auth/components/AcceptInvitation/hooks/useReturningOrganizer"
import { StatusIcon } from "@/features/auth/components/StatusIcon"

// Figma (Design system v2): Přijetí pozvánky · nepřihlášený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28426-61008 (360 px: 28426-61096)
// Figma (Design system v2): Přijetí pozvánky · už přihlášený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28426-61058 (360 px: 28426-61147)
export function ReturningOrganizer({
  token,
  email,
  inviterName,
  organizationName,
  onInvalid,
}: {
  token: string
  email: string
  inviterName: string | null
  organizationName: string
  onInvalid: () => void
}) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const { password, setPassword, isSignedIn, signInError, isSubmitting, submit, error } =
    useReturningOrganizer({ token, email, onInvalid })
  const isUnverified = signInError === "unverified"
  return (
    <>
      <StatusIcon
        icon={Users}
        tone="brand"
      />
      <h1 className="text-center text-2xl font-bold">{t("invitation.title")}</h1>
      <p className="text-center text-muted-foreground">
        {inviterName &&
          t("invitation.intro", {
            inviter: inviterName,
            organization: organizationName.replace(/\.$/, ""),
          })}{" "}
        {t(isSignedIn ? "invitation.signedInNote" : "invitation.signInNote")}
      </p>
      <form
        onSubmit={submit}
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
        {!isSignedIn && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="invitation-password">{t("invitation.password")}</Label>
            <PasswordInput
              id="invitation-password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        )}
        {(signInError ?? error) && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>
              {error
                ? (translatedErrorMessage(error) ?? t("invitation.failed"))
                : signInError === "rateLimited"
                  ? tErrors("TOO_MANY_REQUESTS")
                  : t(isUnverified ? "invitation.verifyEmail" : "form.errors.invalidCredentials")}
            </AlertTitle>
          </Alert>
        )}
        <PendingButton
          type="submit"
          className="h-12 w-full"
          size="lg"
          isPending={isSubmitting}
        >
          {t(isSignedIn ? "invitation.submit" : "invitation.signInSubmit")}
        </PendingButton>
        {!isSignedIn && (
          <Link
            to={ROUTES.organizer.forgotPassword}
            state={{ recoveryEmail: email }}
            className="self-center py-1 text-link underline underline-offset-2"
          >
            {t(isUnverified ? "passwordReset.requestTitle" : "passwordReset.forgot")}
          </Link>
        )}
      </form>
    </>
  )
}
