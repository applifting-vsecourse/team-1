import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"

import {
  createOrganization,
  myOnboardingOrganizationsQueryOptions,
  type OrganizationProfile,
} from "@/features/auth/api/organizationOnboarding"
import { RegistrationLayout } from "@/features/auth/components/RegistrationLayout/RegistrationLayout"

export function CreateOrganizationForm({
  onCreated,
}: {
  onCreated: (profile: OrganizationProfile) => void
}) {
  const { t } = useTranslation("auth")
  const [name, setName] = useState("")
  const [isSubmitted, setSubmitted] = useState(false)
  const [isPending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setFailure(null)
    if (!name.trim()) return
    setPending(true)
    try {
      const organization = await createOrganization(name.trim())
      queryClient.setQueryData(myOnboardingOrganizationsQueryOptions().queryKey, [
        { id: organization.id, name: organization.name },
      ])
      onCreated(organization)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : t("registration.failed"))
    } finally {
      setPending(false)
    }
  }

  return (
    <RegistrationLayout
      isSignedIn
      step="organizationStep"
    >
      <Seo title={t("registration.createOrganizationTitle")} />
      <h1 className="text-center text-2xl font-bold">
        {t("registration.createOrganizationTitle")}
      </h1>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <label
            htmlFor="organization-name"
            className="text-sm font-medium"
          >
            {t("registration.organizationName")}
          </label>
          <Input
            id="organization-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Lipno Events"
            aria-invalid={isSubmitted && !name.trim()}
          />
          {isSubmitted && !name.trim() ? (
            <p className="text-sm text-destructive">{t("registration.nameRequired")}</p>
          ) : null}
        </div>
        {failure ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
          className="w-full"
        >
          {t("registration.createOrganization")}
        </PendingButton>
      </form>
    </RegistrationLayout>
  )
}
