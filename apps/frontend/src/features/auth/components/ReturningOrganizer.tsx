import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { PasswordInput } from "@/components/molecules/PasswordInput"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorCode, translatedErrorMessage } from "@/lib/api-client"

import { joinOrganization } from "@/features/auth/api/invitation"
import { StatusIcon } from "@/features/auth/components/StatusIcon"
import { useSession } from "@/features/auth/hooks/useSession"
import { authClient } from "@/features/auth/lib/auth-client"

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
  const { user, isPending } = useSession()
  const isSignedIn = user?.email.toLowerCase() === email
  const [password, setPassword] = useState("")
  const [hasInvalidCredentials, setHasInvalidCredentials] = useState(false)
  const client = useQueryClient()
  const navigate = useNavigate()
  const mutation = useMutation({
    mutationFn: async () => {
      setHasInvalidCredentials(false)
      if (!isSignedIn) {
        const { error } = await authClient.signIn.email({ email, password, rememberMe: true })
        if (error) {
          setHasInvalidCredentials(true)
          return false
        }
      }
      await joinOrganization(token)
      return true
    },
    onSuccess: async (isAccepted) => {
      if (!isAccepted) return
      client.clear()
      await navigate({ to: ROUTES.organizer.events })
    },
    onError: (error) => {
      if (apiErrorCode(error) === "INVITATION_INVALID") onInvalid()
    },
  })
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
        onSubmit={(event) => {
          event.preventDefault()
          if (!mutation.isPending && !isPending) mutation.mutate()
        }}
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
        {hasInvalidCredentials && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {t("form.errors.invalidCredentials")}
          </p>
        )}
        {mutation.error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {translatedErrorMessage(mutation.error) ?? t("invitation.failed")}
          </p>
        )}
        <PendingButton
          type="submit"
          className="h-12 w-full"
          size="lg"
          isPending={mutation.isPending || isPending}
        >
          {t(isSignedIn ? "invitation.submit" : "invitation.signInSubmit")}
        </PendingButton>
        {!isSignedIn && (
          <Link
            to={ROUTES.organizer.forgotPassword}
            className="self-center py-1 text-link underline underline-offset-2"
          >
            {t("passwordReset.forgot")}
          </Link>
        )}
      </form>
    </>
  )
}
