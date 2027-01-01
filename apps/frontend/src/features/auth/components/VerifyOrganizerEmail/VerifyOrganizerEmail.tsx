import { Link } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BrandDivider } from "@/components/atoms/BrandDivider"
import { Seo } from "@/components/atoms/Seo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { RegistrationLayout } from "@/features/auth/components/RegistrationLayout/RegistrationLayout"
import { EmailVerificationBypass } from "@/features/auth/components/VerifyOrganizerEmail/EmailVerificationBypass"
import { useEmailVerification } from "@/features/auth/components/VerifyOrganizerEmail/hooks/useEmailVerification"

type Props = { email: string; error?: string }

// Figma v2: Ověřte svůj e-mail · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22456-11182
// Figma v2: Ověřovací odkaz vypršel · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21238-11168
export function VerifyOrganizerEmail({ email, error }: Props) {
  const { t } = useTranslation("auth")
  const verification = useEmailVerification(email, error)
  const { isResent, isExpired, isPending, failure, resend } = verification
  const title = t(isExpired ? "registration.expiredTitle" : "registration.verifyTitle")

  return (
    <RegistrationLayout>
      <Seo title={title} />
      <h1 className="text-center text-2xl font-bold tracking-tight">{title}</h1>
      <BrandDivider />
      {isResent && (
        <p
          role="status"
          className="font-medium text-primary"
        >
          {t("registration.resent")}
        </p>
      )}
      {isExpired ? (
        <Alert
          variant="destructive"
          className="border-destructive bg-card"
        >
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>{t("registration.expiredAlertTitle")}</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            {t("registration.expiredAlertDescription", { email })}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {email ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">{t("registration.verifySent")}</p>
              <p className="break-all">{email}</p>
            </div>
          ) : null}
          <p>{t("registration.verifyDescription")}</p>
        </>
      )}
      {failure ? (
        <Alert variant="destructive">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        size="lg"
        disabled={isPending || !email}
        onClick={() => void resend()}
        className="h-12 w-full"
      >
        {t(isExpired ? "registration.expiredAction" : "registration.resend")}
      </Button>
      {isExpired ? null : <p className="text-muted-foreground">{t("registration.checkSpam")}</p>}
      <Button
        asChild
        variant="outline"
        size="lg"
        className="h-12 w-full"
      >
        <Link to={ROUTES.organizer.register}>{t("registration.correctEmail")}</Link>
      </Button>
      {isExpired ? null : (
        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-12 w-full"
        >
          <Link to={ROUTES.organizer.login}>{t("registration.signIn")}</Link>
        </Button>
      )}
      {verification.canBypass ? (
        <EmailVerificationBypass
          shouldAskPassword={verification.shouldAskPassword}
          password={verification.password}
          onPasswordChange={verification.setPassword}
          isPending={verification.isPending}
          onVerify={() => void verification.verifyWithoutEmail()}
        />
      ) : null}
    </RegistrationLayout>
  )
}
