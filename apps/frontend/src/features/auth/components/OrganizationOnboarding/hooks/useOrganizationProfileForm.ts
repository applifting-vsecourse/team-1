import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  organizationProfileQueryOptions,
  saveOrganizationProfile,
  type OrganizationProfile,
} from "@/features/auth/api/organizationOnboarding"
import {
  isValidBankAccount,
  isValidContactEmail,
} from "@/features/auth/components/OrganizationOnboarding/lib/organization-profile"

export function useOrganizationProfileForm(
  profile: OrganizationProfile,
  onSaved: (profile: OrganizationProfile) => void,
) {
  const { t } = useTranslation("auth")
  const [contactEmail, setContactEmail] = useState(profile.contactEmail ?? "")
  const [contactPhone, setContactPhone] = useState(profile.contactPhone ?? "")
  const [bankAccount, setBankAccount] = useState(profile.bankAccount)
  const [isSubmitted, setSubmitted] = useState(false)
  const [isPending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const isValidEmail = isValidContactEmail(contactEmail)
  const isValidBank = isValidBankAccount(bankAccount)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setFailure(null)
    if (!isValidEmail || !isValidBank) return
    setPending(true)
    try {
      const saved = await saveOrganizationProfile(profile.id, {
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        bankAccount: bankAccount.trim(),
      })
      queryClient.setQueryData(organizationProfileQueryOptions(profile.id).queryKey, saved)
      onSaved(saved)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : t("registration.failed"))
    } finally {
      setPending(false)
    }
  }

  return {
    contactEmail,
    setContactEmail,
    contactPhone,
    setContactPhone,
    bankAccount,
    setBankAccount,
    isEmailInvalid: isSubmitted && !isValidEmail,
    isBankInvalid: isSubmitted && !isValidBank,
    isPending,
    failure,
    submit,
  }
}
