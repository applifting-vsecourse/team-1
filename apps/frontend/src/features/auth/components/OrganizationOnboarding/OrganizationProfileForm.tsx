import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { Alert, AlertTitle } from "@/components/ui/alert"

import type { OrganizationProfile } from "@/features/auth/api/organizationOnboarding"
import { useOrganizationProfileForm } from "@/features/auth/components/OrganizationOnboarding/hooks/useOrganizationProfileForm"
import { OrganizationField } from "@/features/auth/components/OrganizationOnboarding/OrganizationField"
import { RegistrationLayout } from "@/features/auth/components/RegistrationLayout/RegistrationLayout"

export function OrganizationProfileForm({
  profile,
  onSaved,
}: {
  profile: OrganizationProfile
  onSaved: (profile: OrganizationProfile) => void
}) {
  const { t } = useTranslation("auth")
  const form = useOrganizationProfileForm(profile, onSaved)

  return (
    <RegistrationLayout
      isSignedIn
      step="profileStep"
    >
      <Seo title={t("registration.profileTitle")} />
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-bold">{t("registration.profileTitle")}</h1>
        <p className="text-muted-foreground">{t("registration.profileIntro")}</p>
      </div>
      <form
        noValidate
        onSubmit={(event) => void form.submit(event)}
        className="flex flex-col gap-4"
      >
        <OrganizationField
          id="organization-contact"
          label={t("registration.contactEmail")}
          type="email"
          value={form.contactEmail}
          onChange={(event) => form.setContactEmail(event.target.value)}
          placeholder="info@lipno.example.cz"
          aria-invalid={form.isEmailInvalid}
          error={form.isEmailInvalid ? t("registration.emailInvalid") : undefined}
        />
        <OrganizationField
          id="organization-phone"
          label={t("registration.phone")}
          type="tel"
          value={form.contactPhone}
          onChange={(event) => form.setContactPhone(event.target.value)}
          placeholder="+420 777 123 456"
        />
        <OrganizationField
          id="organization-bank"
          label={t("registration.bankAccount")}
          value={form.bankAccount}
          onChange={(event) => form.setBankAccount(event.target.value)}
          placeholder="2900123456/2010"
          aria-invalid={form.isBankInvalid}
          error={form.isBankInvalid ? t("registration.bankInvalid") : undefined}
        />
        {form.failure ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>{form.failure}</AlertTitle>
          </Alert>
        ) : null}
        <PendingButton
          isPending={form.isPending}
          type="submit"
          size="lg"
          className="w-full"
        >
          {t("registration.saveProfile")}
        </PendingButton>
      </form>
    </RegistrationLayout>
  )
}
