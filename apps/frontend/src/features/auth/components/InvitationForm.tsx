import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { TriangleAlert, Users } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { PasswordInput } from "@/components/molecules/PasswordInput"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorCode, translatedErrorMessage } from "@/lib/api-client"

import { acceptInvitation } from "@/features/auth/api/invitation"
import { MIN_PASSWORD_LENGTH, PasswordRule } from "@/features/auth/components/PasswordRule"
import { StatusIcon } from "@/features/auth/components/StatusIcon"
import { authClient } from "@/features/auth/lib/auth-client"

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
  const client = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [isSubmitted, setIsSubmitted] = useState(false)
  const isValidName = name.trim().length > 0
  const isValidPassword = password.length >= MIN_PASSWORD_LENGTH
  const mutation = useMutation({
    mutationFn: async () => {
      await acceptInvitation({ token, name: name.trim(), password })
      const { error } = await authClient.signIn.email({ email, password, rememberMe: true })
      // The account exists by now; signing in by hand is the way on.
      return { isSignedIn: !error }
    },
    onSuccess: async ({ isSignedIn }) => {
      // Whoever was signed in here before leaves nothing behind.
      client.clear()
      await navigate({ to: isSignedIn ? ROUTES.organizer.events : ROUTES.organizer.login })
    },
    onError: (error) => {
      if (apiErrorCode(error) === "INVITATION_INVALID") onInvalid()
    },
  })

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitted(true)
    if (isValidName && isValidPassword && !mutation.isPending) mutation.mutate()
  }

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
        <div className="flex flex-col gap-2">
          <Label htmlFor="invitation-name">{t("invitation.name")}</Label>
          <Input
            id="invitation-name"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={isSubmitted && !isValidName}
            aria-describedby={isSubmitted && !isValidName ? "invitation-name-error" : undefined}
          />
          {isSubmitted && !isValidName ? (
            <p
              id="invitation-name-error"
              role="alert"
              className="text-sm text-field-error"
            >
              {t("invitation.nameRequired")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="invitation-password">{t("invitation.password")}</Label>
          <PasswordInput
            id="invitation-password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={isSubmitted && !isValidPassword}
            aria-describedby="invitation-password-rule"
          />
          <PasswordRule
            id="invitation-password-rule"
            password={password}
            hasError={isSubmitted && !isValidPassword}
          />
        </div>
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
