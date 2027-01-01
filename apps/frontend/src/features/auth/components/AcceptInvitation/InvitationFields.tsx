import { useTranslation } from "react-i18next"

import { PasswordInput } from "@/components/molecules/PasswordInput"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { PasswordRule } from "@/features/auth/components/PasswordRule/PasswordRule"

export function InvitationFields({
  name,
  password,
  hasNameError,
  hasPasswordError,
  onNameChange,
  onPasswordChange,
}: {
  name: string
  password: string
  hasNameError: boolean
  hasPasswordError: boolean
  onNameChange: (name: string) => void
  onPasswordChange: (password: string) => void
}) {
  const { t } = useTranslation("auth")

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invitation-name">{t("invitation.name")}</Label>
        <Input
          id="invitation-name"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          aria-invalid={hasNameError}
          aria-describedby={hasNameError ? "invitation-name-error" : undefined}
        />
        {hasNameError ? (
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
          onChange={(event) => onPasswordChange(event.target.value)}
          aria-invalid={hasPasswordError}
          aria-describedby="invitation-password-rule"
        />
        <PasswordRule
          id="invitation-password-rule"
          password={password}
          hasError={hasPasswordError}
        />
      </div>
    </>
  )
}
