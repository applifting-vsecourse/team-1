import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type EmailVerificationBypassProps = {
  shouldAskPassword: boolean
  password: string
  onPasswordChange: (password: string) => void
  isPending: boolean
  onVerify: () => void
}

/** Staging and demo only: verifies the account without the e-mail link. */
export function EmailVerificationBypass({
  shouldAskPassword,
  password,
  onPasswordChange,
  isPending,
  onVerify,
}: EmailVerificationBypassProps) {
  const { t } = useTranslation("auth")

  return (
    <section className="flex flex-col gap-3 rounded-lg border bg-muted p-3">
      <h2 className="font-semibold">{t("registration.demoTitle")}</h2>
      <p className="text-sm">{t("registration.demoHint")}</p>
      {shouldAskPassword ? (
        <div className="flex flex-col gap-2">
          <label
            htmlFor="bypass-password"
            className="text-sm font-medium"
          >
            {t("registration.verifyBypassPassword")}
          </label>
          <Input
            id="bypass-password"
            className="h-12"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
          />
        </div>
      ) : null}
      <Button
        size="lg"
        variant="outline"
        disabled={isPending || (shouldAskPassword && !password)}
        onClick={onVerify}
        className="h-12 w-full"
      >
        {t("registration.verifyBypass")}
      </Button>
    </section>
  )
}
